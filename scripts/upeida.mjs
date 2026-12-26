import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import { importLocal } from "./import-local.mjs";
import { AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";
import { km, measure } from "../src/app/lib/spatial.mjs";
import { parseMap } from "../src/app/components/map/parse.mjs";

const read = (name) => JSON.parse(readFileSync("data/" + name + ".json"));
const { base, verified, operational, proposals, proposalReport } =
  read("upeida");
const lines = read("upeida-lines"),
  cities = read("cities");
const projectRows = [],
  parts = [],
  layers = [],
  folders = [];
const category = "expressway";
const credit =
  "Generalized alignment © OpenStreetMap contributors (ODbL) via OpenFreeMap, 20 Dec 2026. Package limits interpolated by distance. Unsuitable for navigation.";
const refs =
  "Reference points only. Towns show the general area. No proposed route distance is measured. Town data © GeoNames (CC BY 4.0).";
const osm = "https://www.openstreetmap.org/copyright";
const geonames = "https://www.geonames.org/";
const facts = (obj) =>
  Object.entries(obj)
    .filter(([, v]) => v != null)
    .map(([label, value]) => ({ label, value: String(value) }));
const xml = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const idFor = (path) =>
  createHash("sha256")
    .update("upeida/" + path)
    .digest("hex")
    .slice(0, 24);
const label = (tag, value) => "<" + tag + ">" + xml(value) + "</" + tag + ">";
const header =
  '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><Style id="completed"><LineStyle><color>ff5a7308</color><width>5</width></LineStyle></Style><Style id="proposed"><IconStyle><color>ffd86731</color></IconStyle></Style>';
const end = "</Document></kml>";
function placemark(name, info, events, shape, status) {
  const text = [
    info.description,
    ...info.facts.map((f) => f.label + " · " + f.value),
    ...events.map((e) => e.date + " · " + e.title + " " + e.source),
    ...info.sources,
  ].join("\n");
  const properties = {
    status,
    verified,
    ...Object.fromEntries(info.facts.map((f) => [f.label, f.value])),
    ...(status === "proposed"
      ? { role: "proposal-reference" }
      : { lengthKm: info.officialKm }),
  };
  return (
    "<Placemark>" +
    label("name", name) +
    label("description", text) +
    label("styleUrl", "#" + status) +
    "<ExtendedData>" +
    Object.entries(properties)
      .map(
        ([k, v]) => '<Data name="' + k + '">' + label("value", v) + "</Data>",
      )
      .join("") +
    "</ExtendedData>" +
    shape +
    "</Placemark>"
  );
}
// Use the same boundary point on both sides of every split.
function linearReference(line) {
  const d = [0];
  for (let i = 1; i < line.length; i++)
    d.push(d.at(-1) + km(line[i - 1], line[i]));
  const total = d.at(-1);
  function at(f) {
    assert(f >= 0 && f <= 1);
    if (f === 0 || f === 1) return f ? line.at(-1) : line[0];
    const j = d.findIndex((v) => v >= total * f);
    const t = (total * f - d[j - 1]) / (d[j] - d[j - 1]);
    return line[j - 1].map((v, i) => +(v + (line[j][i] - v) * t).toFixed(6));
  }
  return {
    total,
    slice: (a, b) => [
      at(a),
      ...line.filter((_, i) => d[i] > total * a && d[i] < total * b),
      at(b),
    ],
  };
}
async function layer(project, component, name, marks, events, status) {
  const { geojson, stationsGeojson, skipped } = await parseMap(
    "part.kml",
    Buffer.from(header + marks + end),
  );
  assert.equal(skipped, 0);
  const derived = measure({ geojson, stationsGeojson });
  assert(derived.metrics.regions["UTTAR PRADESH"]);
  if (status === "proposed") {
    assert(stationsGeojson.features.length >= 1);
    assert.equal(derived.metrics.count, 0);
  } else assert(derived.metrics.km > 0);
  layers.push({
    _id: idFor(component || project),
    category,
    project,
    component,
    name,
    verified,
    status,
    events,
    filename: project.split("/")[1] + ".kmz",
    geojson,
    stationsGeojson,
    ...derived,
  });
}
async function archive(file, content) {
  const zip = new JSZip();
  zip.file("doc.kml", header + content + end, {
    date: new Date(verified + "T00:00:00Z"),
  });
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
  const parsed = await parseMap(file, bytes);
  assert.equal(
    parsed.geojson.features.length + parsed.stationsGeojson.features.length,
    content.match(/<Placemark>/g).length,
  );
  if (!process.argv.includes("--check")) writeFileSync("public/" + file, bytes);
}
if (!process.argv.includes("--check"))
  mkdirSync("public/upeida", { recursive: true });
for (const p of [...operational, ...proposals]) {
  const project = category + "/" + p.slug,
    marks = [];
  const source =
    base + (p.opened ? p.page || p.slug + "-expressway" : "proposed-plans");
  const common = { _id: project, category, name: p.name, source, verified };
  if (p.opened) {
    const sources = [source, ...p.sources, osm];
    const { chainage: c, places } = p;
    const lengths =
      p.lengths || c.slice(1).map((v, i) => +(v - c[i]).toFixed(3));
    const sum = lengths.reduce((a, b) => a + b, 0);
    const route = linearReference(lines[p.slug]);
    assert(
      Math.abs(sum - p.km) < 0.06 && Math.abs(route.total / p.km - 1) < 0.01,
    );
    assert.equal(places.length, c.length);
    const [date, title, status, url] = p.earlier;
    const events = [{ date, title, status, source: url || source }];
    if (p.slug === "agra-lucknow")
      events.push({
        date: "2015-03-31",
        title:
          "Quarter-end snapshot · construction started during January–March",
        status: "uc",
        source,
      });
    if (p.slug === "purvanchal")
      events.push({
        date: "2018-10-31",
        title: "Month-end snapshot · EPC contracts effective in October",
        status: "uc",
        source,
      });
    if (p.slug === "ganga")
      events.push({
        date: "2024-06-10",
        title: "UPEIDA announces construction monitoring agreements",
        status: "uc",
        source:
          "https://invest.up.gov.in/wp-content/uploads/2024/06/English-PR_110624.pdf",
      });
    events.push({
      date: p.opened,
      title: "Corridor inaugurated",
      status: "completed",
      source,
    });
    projectRows.push({
      ...common,
      shortName: p.code,
      officialKm: p.km,
      sources,
      description: [
        "UPEIDA · " + places[0] + " to " + places.at(-1) + ".",
        p.note,
        credit,
      ]
        .filter(Boolean)
        .join(" "),
      facts: facts({
        Lanes: p.lanes,
        "Civil packages": lengths.length,
        Inauguration: p.opened,
        "Project cost": p.cost,
      }),
    });
    let cursor = 0;
    for (const [i, length] of lengths.entries()) {
      const group = Math.floor(i / 3),
        code = p.code + "-" + String(i + 1).padStart(2, "0");
      const name = code + " · " + places[i] + " – " + places[i + 1],
        component = project + "/" + code.toLowerCase();
      const builder = p.builders?.[i] || p.subcontractors?.[group];
      assert(builder || p.groups?.[group]);
      const info = {
        _id: component,
        project,
        name,
        verified,
        officialKm: length,
        source,
        sources,
        description:
          "UPEIDA · " +
          p.name +
          ". Milestones refer to the corridor. " +
          credit,
        facts: facts({
          Builder: builder,
          Concessionaire: p.groups?.[group],
          Chainage: c[i] + " → " + c[i + 1] + " km",
          "Contract award": p.awards
            ? "₹" + p.awards[i].toFixed(2) + " crore"
            : null,
          "Concession group": p.groups ? group + 1 : null,
          "Corridor status": "Operational",
        }),
      };
      parts.push(info);
      const segment = route.slice(cursor / sum, (cursor + length) / sum);
      cursor += length;
      const mark = placemark(
        name,
        info,
        events,
        "<LineString><tessellate>1</tessellate>" +
          label("coordinates", segment.map((v) => v.join(",")).join(" ")) +
          "</LineString>",
        "completed",
      );
      marks.push(mark);
      await layer(project, component, name, mark, events, "completed");
    }
    console.log(
      p.name,
      lengths.length,
      route.total.toFixed(2),
      "mapped km /",
      p.km,
    );
  } else {
    const sources = [
      source,
      proposalReport,
      p.source,
      p.extra,
      geonames,
      osm,
    ].filter(Boolean);
    const info = {
      ...common,
      sources,
      description: "UPEIDA · " + p.note + " " + refs,
      facts: facts({
        "Reported proposal": p.km + " km",
        Mapping: "Reference points only",
      }),
    };
    projectRows.push(info);
    const events = [
      {
        date: "2026-12-14",
        title:
          "Planning update · " +
          (p.agencySelected
            ? "construction agencies selected"
            : "project development fast-tracked"),
        source: proposalReport,
        status: "proposed",
      },
    ];
    for (const place of p.places) {
      const city = cities.find((r) => r[0] === place);
      assert(city, "Unknown reference town: " + place);
      const coords = city.slice(1, 3);
      const name = place + " · area reference";
      marks.push(
        placemark(
          p.name + " / " + name,
          info,
          events,
          "<Point>" + label("coordinates", coords.join(",")) + "</Point>",
          "proposed",
        ),
      );
    }
    await layer(project, undefined, p.name, marks.join(""), events, "proposed");
  }
  const folder =
    "<Folder>" + label("name", p.name) + marks.join("") + "</Folder>";
  folders.push(folder);
  await archive("upeida/" + p.slug + ".kmz", folder);
}
assert.equal(new Set(layers.map((l) => l.fingerprint)).size, layers.length);
await archive("upeida.kmz", folders.join(""));
const entries = [
  ["project", AtlasProject, projectRows],
  ["component", Component, parts],
  ["layer", Layer, layers],
];
await importLocal(entries, category, "UPEIDA research snapshot");
export const snapshot = { projects: projectRows, components: parts, layers };
