import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import JSZip from "jszip";
import { importLocal } from "./import-local.mjs";
import { AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";
import { railSource } from "../src/app/lib/railSources.mjs";
import { measure } from "../src/app/lib/spatial.mjs";
import { parseMap } from "../src/app/components/map/parse.mjs";

const read = (name) => JSON.parse(readFileSync("data/" + name + ".json"));
const d = read("mahsr"),
  alignment = read("mahsr-line");
const { verified, limits, civil, contracts } = d;
const category = "high-speed-rail",
  project = category + "/mahsr";
const facts = (entries) => entries.map(([label, value]) => ({ label, value }));
const terms = (c) =>
  c.builder +
  " · " +
  c.scope +
  (c.crore ? " · ≈ ₹" + c.crore.toLocaleString("en-IN") + " crore" : "");
const note =
  "NHSRCL 2021 design drawing. Station markers are projected from drawing labels. Section limits are estimated from chainage markers. The mapped line covers km 0–508, excluding the outer works at both ends.";
const corridor = {
  _id: project,
  category,
  verified,
  officialKm: d.officialKm,
  name: "Mumbai–Ahmedabad High-Speed Rail",
  shortName: "MAHSR",
  description:
    "Mumbai BKC to Sabarmati via Ahmedabad. " +
    note +
    " Civil contract months and approximate values follow JTTRI’s July 2025 table. Specialist contracts are selected awards.",
  source: d.overview,
  sources: [
    ...new Set([
      d.overview,
      d.technical,
      d.report,
      d.chainage,
      d.lengthSource,
      d.progress,
      ...contracts.map((c) => c.source),
    ]),
  ],
  facts: facts([
    ["Developer", "National High Speed Rail Corporation Limited (NHSRCL)"],
    ["Service", "Bullet train · under construction"],
    ["Planned operating speed", "320 km/h"],
    ["Stations", "12"],
    ["Rolling stock depots", "Thane, Surat and Sabarmati"],
  ]),
};
const xml = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
function mark(name, body, description, fields) {
  return (
    "<Placemark><name>" +
    xml(name) +
    "</name><description>" +
    xml(description) +
    "</description><styleUrl>#work</styleUrl><ExtendedData>" +
    Object.entries(fields)
      .map(
        ([k, v]) =>
          '<Data name="' + k + '"><value>' + xml(v) + "</value></Data>",
      )
      .join("") +
    "</ExtendedData>" +
    body +
    "</Placemark>"
  );
}
const wrap = (body) =>
  '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>MAHSR</name><Style id="work"><LineStyle><color>ff0069e8</color><width>5</width></LineStyle></Style>' +
  body +
  "</Document></kml>";
const components = [],
  layers = [],
  folders = [];
const milestones = [
  null,
  ["2026-04-09", "Tunnel boring machine assembly began at Vikhroli"],
  ["2026-02-03", "Second mountain tunnel breakthrough in Palghar"],
  null,
  null,
  null,
  ["2026-04-27", "Sabarmati River bridge construction update"],
];
for (const [i, c] of civil.entries()) {
  const { code, builder, month, crore, stations } = c;
  const a = alignment[i];
  assert.equal(a.code, code);
  assert.deepEqual(Object.keys(a.stations), stations);
  if (i)
    assert.deepEqual(a.coordinates[0], alignment[i - 1].coordinates.at(-1));
  const component = project + "/" + code.toLowerCase(),
    name = code + " · " + c.name;
  const related = contracts.filter((r) => r.sections.includes(i + 1));
  const sources = [
    ...new Set([
      c.source,
      d.report,
      d.technical,
      d.chainage,
      ...related.map((r) => r.source),
    ]),
  ];
  const info = {
    _id: component,
    project,
    name,
    verified,
    officialKm: +(limits[i + 1] - limits[i]).toFixed(3),
    source: c.source,
    sources,
    description: c.scope + " " + note,
    facts: facts([
      ["Builder", builder],
      [
        "Chainage",
        limits[i].toFixed(3) + " → " + limits[i + 1].toFixed(3) + " km",
      ],
      [
        "Civil contract",
        month + " · ≈ ₹" + crore.toLocaleString("en-IN") + " crore",
      ],
      ...(stations.length ? [["Stations", stations.join(", ")]] : []),
      ...related.map((r) => [r.group + " · " + r.code, terms(r)]),
    ]),
  };
  components.push(info);
  const events = [
    {
      date: month,
      title: code + " civil contract · " + builder,
      status: "uc",
      source: d.report,
    },
  ];
  if (milestones[i])
    events.push({
      date: milestones[i][0],
      title: milestones[i][1],
      status: "uc",
      source: d.progress,
    });
  const fields = {
    Status: "Under construction",
    Package: code,
    Builder: builder,
  };
  const description = [
    info.description,
    ...info.facts.map((f) => f.label + " · " + f.value),
    ...new Set(sources.map(railSource)),
  ].join("\n");
  const body =
    mark(
      name,
      "<LineString><tessellate>1</tessellate><coordinates>" +
        a.coordinates.map((p) => p.join(",")).join(" ") +
        "</coordinates></LineString>",
      description,
      fields,
    ) +
    stations
      .map((stop) =>
        mark(
          stop,
          "<Point><coordinates>" +
            a.stations[stop].join(",") +
            "</coordinates></Point>",
          description,
          fields,
        ),
      )
      .join("");
  folders.push("<Folder><name>" + xml(name) + "</name>" + body + "</Folder>");
  const { geojson, stationsGeojson, skipped } = await parseMap(
    "section.kml",
    Buffer.from(wrap(body)),
  );
  assert.equal(skipped, 0);
  const derived = measure({ geojson, stationsGeojson });
  assert.equal(derived.metrics.count, stations.length);
  layers.push({
    _id: createHash("sha256").update(component).digest("hex").slice(0, 24),
    category,
    project,
    component,
    name,
    verified,
    status: "u/c",
    events,
    filename: "mahsr.kmz",
    geojson,
    stationsGeojson,
    ...derived,
  });
}
const zip = new JSZip();
zip.file(
  "doc.kml",
  wrap(
    "<description>" +
      xml(
        [
          corridor.description,
          ...contracts.map(
            (c) => c.code + " · " + terms(c) + " " + railSource(c.source),
          ),
        ].join("\n"),
      ) +
      "</description>" +
      folders.join(""),
  ),
  { date: new Date(verified + "T00:00:00Z") },
);
const bytes = await zip.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
});
const parsed = await parseMap("mahsr.kmz", bytes);
assert.equal(parsed.geojson.features.length, 8);
assert.equal(parsed.stationsGeojson.features.length, 12);
assert.equal(parsed.skipped, 0);
const { metrics } = measure(parsed);
assert(Math.abs(metrics.km - d.officialKm) < 3);
console.log(metrics);
if (!process.argv.includes("--check")) writeFileSync("public/mahsr.kmz", bytes);
corridor.role = "route";
for (const c of components) c.role = "package";
export const snapshot = { projects: [corridor], components, layers };
await importLocal(
  [
    ["project", AtlasProject, snapshot.projects],
    ["component", Component, components],
    ["layer", Layer, layers],
  ],
  category,
  "Mumbai–Ahmedabad HSR research",
);
