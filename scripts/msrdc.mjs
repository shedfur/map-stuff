import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import JSZip from "jszip";
import inventory from "../data/msrdc.json" with { type: "json" };
import lines from "../data/msrdc-lines.json" with { type: "json" };
import { AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { measure } from "../src/app/lib/spatial.mjs";
import { importLocal } from "./import-local.mjs";
import { linearReference } from "./linear-reference.mjs";

const projects = [],
  components = [],
  layers = [],
  folders = [];
const verified = "2026-12-28",
  category = "expressway";
const check = process.argv.includes("--check");
if (!check) mkdirSync("public/msrdc", { recursive: true });
const xml = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const kml = (content) =>
  '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>' +
  content +
  "</Document></kml>";
const fact = (label, value) => ({ label, value: String(value) });
const colors = { completed: "ff5a7308", proposed: "ffd86731", uc: "ff126dc8" };

async function archive(name, body) {
  const zip = new JSZip();
  zip.file("doc.kml", kml(body), { date: new Date(verified + "T00:00:00Z") });
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
  const parsed = await parseMap(name + ".kmz", bytes);
  assert.equal(
    parsed.geojson.features.length,
    body.match(/<Placemark>/g).length,
  );
  if (!check) writeFileSync("public/" + name + ".kmz", bytes);
}

for (const p of inventory) {
  const project = category + "/" + p.slug;
  const sketch = !lines[p.slug];
  const sources = [...p.sources];
  if (!sketch) sources.push("https://www.openstreetmap.org/copyright");
  const mapping = sketch
    ? "Indicative corridor. Bends and package positions are illustrative. Excluded from measured kilometres. Status refers to the corridor unless a package milestone is cited."
    : "Generalized route © OpenStreetMap contributors (ODbL) via OpenFreeMap, 27 Dec 2026. Package limits interpolated by distance.";
  const common = {
    verified,
    source: sources[0],
    sources,
    description: p.note + " " + mapping,
  };
  projects.push({
    ...common,
    _id: project,
    category,
    role: "route",
    authority: "MSRDC",
    name: p.name,
    officialKm: sketch ? undefined : p.km,
    facts: p.km && sketch ? [fact("Reported length", p.km + " km")] : [],
  });
  const marks = [];
  for (const section of p.sections) {
    const { status, date, event, packages } = section;
    const route = linearReference(section.sketch || lines[p.slug]);
    const rows = packages || [[null, p.name, p.km]];
    const sum = rows.reduce((n, row) => n + (row[2] ?? 1), 0);
    let cursor = 0;
    for (const [i, [code, scope, length, builder, detail]] of rows.entries()) {
      const component = code ? project + "/" + code.toLowerCase() : undefined;
      const name = code ? code + " · " + scope : scope;
      const facts = [
        builder
          ? fact("Builder", builder)
          : fact("Procurement", detail || "Award unverified"),
        ...(builder && detail
          ? [fact(detail.startsWith("₹") ? "Contract value" : "Scope", detail)]
          : []),
        fact("Route", p.name),
      ];
      if (!component) projects.at(-1).facts.push(...facts.slice(0, 1));
      if (component)
        components.push({
          ...common,
          _id: component,
          project,
          role: "package",
          name,
          facts,
          officialKm: length,
        });
      const events = [
        { date, title: event, status, source: sources[section.source || 0] },
      ];
      if (p.slug === "pune-ring-road" && status === "uc") {
        events.unshift({
          date: "2026-01-19",
          title: "Package construction reported",
          status: "uc",
          source: sources[6],
        });
      }
      if (["JNE-4", "E2", "W5"].includes(code)) {
        events.unshift({
          date: "2024-10-14",
          title: "MSRDC letter of acceptance",
          status: "proposed",
          source: sources[code === "W5" ? 7 : 8],
        });
      }
      if (p.slug === "samruddhi") {
        const phase = i < 11 ? 0 : i < 13 ? 1 : i === 13 ? 2 : 3;
        events.unshift({
          date: "2019-12-31",
          title: "Year-end snapshot · construction underway",
          status: "uc",
          source: sources[1],
        });
        if (phase < 3)
          events.splice(1, 0, {
            date: ["2022-12-11", "2023-05-26", "2024-03-04"][phase],
            title:
              ["Nagpur – Shirdi", "Shirdi – Bharvir", "Bharvir – Igatpuri"][
                phase
              ] + " phase opened",
            status,
            source: sources[phase === 2 ? 4 : 1],
          });
      }
      const from = cursor / sum;
      cursor += length ?? 1;
      const coords = route
        .slice(from, cursor / sum)
        .map((v) => v.join(","))
        .join(" ");
      const description = [
        common.description,
        ...facts.map((f) => f.label + " · " + f.value),
        length && length + " km",
        ...events.map((e) => e.date + " · " + e.title),
        ...sources,
      ]
        .filter(Boolean)
        .join("\n");
      const role = sketch
        ? '<Data name="role"><value>proposal-sketch</value></Data>'
        : "";
      const mark = `<Placemark><name>${xml(name)}</name><description>${xml(description)}</description><Style><LineStyle><color>${colors[status]}</color><width>4</width></LineStyle></Style><ExtendedData>${role}<Data name="status"><value>${status}</value></Data></ExtendedData><LineString><coordinates>${coords}</coordinates></LineString></Placemark>`;
      marks.push(mark);
      const { geojson, stationsGeojson } = await parseMap(
        "part.kml",
        Buffer.from(kml(mark)),
      );
      const derived = measure({ geojson, stationsGeojson });
      assert.equal(derived.metrics.km === 0, sketch);
      layers.push({
        _id: createHash("sha256")
          .update("msrdc/" + (component || project))
          .digest("hex")
          .slice(0, 24),
        category,
        project,
        component,
        name,
        verified,
        events,
        status: status === "uc" ? "u/c" : status,
        filename: p.slug + ".kmz",
        geojson,
        stationsGeojson,
        ...derived,
      });
    }
  }
  const folder =
    "<Folder><name>" + xml(p.name) + "</name>" + marks.join("") + "</Folder>";
  folders.push(folder);
  await archive("msrdc/" + p.slug, folder);
}
assert.equal(new Set(layers.map((l) => l.fingerprint)).size, layers.length);
await archive("msrdc", folders.join(""));
await importLocal(
  [
    ["project", AtlasProject, projects],
    ["component", Component, components],
    ["layer", Layer, layers],
  ],
  category,
  "MSRDC corridor research",
);
export const snapshot = { projects, components, layers };
