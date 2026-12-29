import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { Category, AtlasProject, Component } from "../../../models/atlas";
import Layer from "../../../models/project";
import { readCatalog } from "./atlas";
import { slugify, reserved, presets, stages } from "./catalog.mjs";
import { optimize } from "./geometry.mjs";
import { measure } from "./spatial.mjs";
import { ADMIN_SESSION_COOKIE, isAdminCookieValid } from "./adminAuth";
const models = {
  layer: Layer,
  category: Category,
  project: AtlasProject,
  component: Component,
};
const clean = (v) => (typeof v === "string" ? v.trim() : "");
function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(Error(message), { status });
}
function url(value) {
  const s = clean(value);
  check(!s || /^https?:\/\//i.test(s), "Use an HTTP or HTTPS source");
  return s;
}
function date(s) {
  if (!s) return "";
  check(
    /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s,
    "Invalid date",
  );
  return s;
}
function metadata(b) {
  const events = (b.events || []).map((e) => {
    check(
      date(e.date) &&
        clean(e.title) &&
        (!e.status || Object.hasOwn(stages, e.status)),
      "Each milestone needs a date and title",
    );
    return {
      date: e.date,
      title: clean(e.title),
      status: e.status || "",
      planned: !!e.planned,
      source: url(e.source),
    };
  });
  const officialKm =
    b.officialKm == null || b.officialKm === "" ? null : Number(b.officialKm);
  check(
    officialKm === null || (Number.isFinite(officialKm) && officialKm >= 0),
    "Invalid distance",
  );
  return { events, verified: date(b.verified), officialKm };
}
async function prepare(body, data) {
  const { kind, id } = body;
  check(Object.hasOwn(models, kind), "Unknown kind");
  const parent = kind === "layer" ? body.project : body.parent;
  const project = data.projects.find((p) => p._id === parent);
  const cat = data.categories.find(
    (c) => c._id === (project?.category || parent),
  );
  const name = clean(body.name);
  check(name, "Name required");
  const fields = { name, ...metadata(body) };
  const slug = slugify(clean(body.slug) || name);
  let target = id;
  if (kind === "layer") {
    check(
      project &&
        (!body.component ||
          data.components.some(
            (c) => c.project === parent && c._id === body.component,
          )),
      "Invalid layer parent",
    );
    check(!id || /^[a-f0-9]{24}$/.test(id), "Invalid layer");
    check(
      !id || data.layers.filter((l) => l._id === id).length <= 1,
      "Shared legacy layers are read-only",
    );
    check(
      !id ||
        data.layers.some((l) => l._id === id && l.project === parent) ||
        body.restore,
      "Unknown layer",
    );
    target =
      id ||
      (/^[a-f0-9]{24}$/.test(body.newId)
        ? body.newId
        : new mongoose.Types.ObjectId().toString());
    Object.assign(fields, {
      category: project.category,
      project: parent,
      component: clean(body.component),
      removed: !!body.remove,
    });
    if (!body.remove) {
      check(Object.hasOwn(stages, body.status), "Choose a stage");
      fields.status = body.status === "uc" ? "u/c" : body.status;
      if (body.geometry) {
        let geometry;
        try {
          geometry = optimize([
            ...body.geometry.geojson.features,
            ...(body.geometry.stationsGeojson?.features || []),
          ]);
        } catch {
          check(false, "Invalid geometry");
        }
        Object.assign(fields, geometry, measure(geometry), {
          filename: clean(body.filename),
          uploadedAt: new Date(),
        });
        delete fields.skipped;
      }
      check(id || fields.geojson, "Geometry required");
    }
  } else {
    const prefix = kind === "category" ? "" : parent + "/";
    if (kind === "project")
      check(cat && cat._id === parent, "Choose a category");
    if (kind === "component")
      check(project && cat?.componentLabel, "Choose a project with components");
    const list =
      kind === "category"
        ? data.categories
        : kind === "project"
          ? data.projects
          : data.components;
    target = id || prefix + slug;
    check(
      id
        ? typeof id === "string" &&
            id.startsWith(prefix) &&
            list.some((x) => x._id === id)
        : slug &&
            !list.some((x) => x._id === target) &&
            !(kind === "category" && reserved.includes(slug)) &&
            !(kind === "project" && Object.hasOwn(presets, slug)),
      "Invalid or occupied path",
      409,
    );
    Object.assign(fields, {
      description: clean(body.description),
      shortName: clean(body.shortName),
      source: url(body.source),
      facts: (body.facts || [])
        .map((f) => ({ label: clean(f.label), value: clean(f.value) }))
        .filter((f) => f.label && f.value),
    });
    if (kind === "category") {
      check(
        body.componentLabel ||
          !data.components.some((c) => c.project.startsWith(target + "/")),
        "Category has components",
      );
      Object.assign(fields, {
        projectLabel: clean(body.projectLabel) || "Project",
        componentLabel: clean(body.componentLabel),
        color: /^#[a-f0-9]{6}$/i.test(body.color) ? body.color : "#176658",
      });
    } else if (kind === "project") {
      fields.category = parent;
      const existing = list.find((p) => p._id === target);
      fields.role =
        existing?.role ||
        body.role ||
        (parent === "metros" ? "network" : "route");
      check(
        ["route", "network"].includes(fields.role),
        "Invalid project structure",
      );
      if (body.authority != null) {
        fields.authority = clean(body.authority);
        check(
          !fields.authority ||
            /^[a-z0-9]+(?:[ -][a-z0-9]+)*$/i.test(fields.authority),
          "Use the authority name or abbreviation",
        );
      }
    } else {
      fields.project = parent;
      fields.role = project.role === "network" ? "route" : "package";
    }
  }
  const current = await models[kind].findById(target).lean();
  check(
    (current?.revision || "") === (body.base || "") && (!current || id),
    "Changed since editing. Reload and review.",
    409,
  );
  if (body.remove) check(current, "Unknown layer");
  const snapshot = { ...current, ...fields };
  if (body.remove) Object.assign(snapshot, { removed: true });
  return { target, kind, snapshot, current };
}
const collection = (name) => mongoose.connection.db.collection(name);
async function warnings({ snapshot: s, kind }) {
  if (kind !== "layer" || s.removed) return [];
  const matches = await Layer.find(
    {
      _id: { $ne: s._id || null },
      removed: { $ne: true },
      $or: [
        { fingerprint: s.fingerprint || "-" },
        { project: s.project, filename: s.filename || "-" },
      ],
    },
    "name project filename fingerprint",
  ).lean();
  return matches.map(
    (m) =>
      (m.fingerprint === s.fingerprint ? "Same geometry" : "Same filename") +
      " · " +
      m.project +
      " · " +
      m.name,
  );
}
const publicDraft = { "body.geometry": 0 };
async function run(req, action) {
  check(
    isAdminCookieValid(req.cookies.get(ADMIN_SESSION_COOKIE)?.value),
    "Sign in again",
    401,
  );
  const data = await readCatalog();
  const drafts = collection("atlasDrafts"),
    history = collection("atlasHistory");
  const id = new URL(req.url).searchParams.get("id");
  if (req.method === "GET") {
    if (action === "history") {
      const records = await history
        .find(
          {},
          {
            projection: {
              "snapshot.geojson": 0,
              "snapshot.stationsGeojson": 0,
              "snapshot.stations": 0,
            },
          },
        )
        .sort({ date: -1 })
        .toArray();
      const heads = new Set();
      for (const model of Object.values(models))
        for (const row of await model.find({}, "revision").lean())
          if (row.revision) heads.add(row.revision);
      const map = new Map(records.map((r) => [r._id, r]));
      const active = new Set();
      for (let rev of heads)
        while (map.has(rev) && !active.has(rev)) {
          active.add(rev);
          rev = map.get(rev).previous;
        }
      return records
        .filter((r) => active.has(r._id))
        .map(({ snapshot, ...r }) => ({
          ...r,
          name: snapshot.name,
          removed: snapshot.removed,
        }));
    }
    if (!id)
      return drafts
        .find({}, { projection: publicDraft })
        .sort({ date: -1 })
        .toArray();
    const d = await drafts.findOne({ _id: id });
    check(d, "Draft missing", 404);
    const p = await prepare(d.body, data);
    return {
      ...d,
      warnings: await warnings(p),
      snapshot: p.snapshot,
      changes: Object.keys(p.snapshot)
        .filter(
          (k) =>
            JSON.stringify(p.snapshot[k]) !== JSON.stringify(p.current?.[k]) &&
            !["stations", "fingerprint", "metrics", "uploadedAt"].includes(k),
        )
        .map((k) => [
          k,
          ...[p.current?.[k], p.snapshot[k]].map((v) =>
            k.includes("eojson") ? v?.features?.length : JSON.stringify(v),
          ),
        ]),
    };
  }
  if (req.method === "DELETE") {
    await drafts.deleteOne({ _id: id });
    return { ok: true };
  }
  const input = await req.json();
  let body = input;
  if (action === "history") {
    const record = await history.findOne({ _id: clean(input.id) });
    check(record, "Unknown revision", 404);
    const { kind, target, snapshot: s } = record;
    const current = await models[kind].findById(target).lean();
    body = {
      ...s,
      kind,
      id: target,
      base: current?.revision || "",
      parent: kind === "project" ? s.category : s.project,
      status: s.status === "u/c" ? "uc" : s.status,
      geometry:
        kind === "layer"
          ? { geojson: s.geojson, stationsGeojson: s.stationsGeojson }
          : undefined,
      restore: true,
      summary: "Restore " + record.date.toISOString(),
    };
    delete body.geojson;
    delete body.stationsGeojson;
    delete body.stations;
  }
  let draft;
  if (action === "publish") {
    draft = await drafts.findOne({
      _id: clean(input.id),
      version: clean(input.version),
    });
    check(draft, "Draft changed. Reload and review.", 409);
    body = draft.body;
  }
  const p = await prepare(body, data);
  const { kind, target, snapshot, current } = p;
  const alerts = await warnings(p);
  if (!draft) {
    if (kind === "layer" && !body.id) body.newId = target;
    const fields = {
      date: new Date(),
      version: randomUUID(),
      body,
      warnings: alerts,
    };
    if (input.draftId && action === "drafts") {
      const result = await drafts.updateOne(
        { _id: clean(input.draftId), version: clean(input.version) },
        { $set: fields },
      );
      check(result.matchedCount, "Draft changed", 409);
      return { id: input.draftId };
    }
    const _id = randomUUID();
    await drafts.insertOne({ _id, ...fields });
    return { id: _id };
  }
  check(
    !alerts.length || input.confirmDuplicate,
    "Review duplicate warning",
    409,
  );
  const model = models[kind];
  const _id = kind === "layer" ? new mongoose.Types.ObjectId(target) : target;
  if (kind === "layer") {
    const project = data.projects.find((p) => p._id === snapshot.project);
    await AtlasProject.updateOne(
      { _id: project._id },
      { $setOnInsert: project },
      { upsert: true, timestamps: false },
    );
  }
  let previous = current?.revision;
  if (current) {
    previous ||= randomUUID();
    await history.updateOne(
      { _id: previous },
      {
        $setOnInsert: {
          kind,
          target,
          date: current.updatedAt || current.uploadedAt || new Date(),
          snapshot: current,
          summary: "Original record",
        },
      },
      { upsert: true },
    );
  }
  const revision = randomUUID();
  snapshot.revision = revision;
  await history.insertOne({
    _id: revision,
    kind,
    target,
    date: new Date(),
    snapshot,
    previous,
    summary:
      clean(body.summary) ||
      (snapshot.removed ? "Removed layer" : current ? "Edited" : "Created"),
  });
  // Only the winning revision chain is visible, even on standalone MongoDB.
  const filter = { _id, revision: current?.revision ?? null };
  if (!current) await model.create({ ...snapshot, _id });
  else {
    const { _id: ignored, ...fields } = snapshot;
    const result = await model.updateOne(
      filter,
      { $set: fields },
      { runValidators: true },
    );
    check(result.matchedCount, "Concurrent edit. Reload and review.", 409);
  }
  await drafts.deleteOne({ _id: draft._id, version: draft.version });
  return { _id: target };
}
export const handler = (action) => async (req) => {
  try {
    return Response.json(await run(req, action));
  } catch (e) {
    if (!e.status) console.error(e.message);
    return Response.json(
      {
        error: e.status
          ? e.message
          : e.code === 11000
            ? "Already published"
            : "Could not process request",
      },
      { status: e.status || (e.code === 11000 ? 409 : 500) },
    );
  }
};
