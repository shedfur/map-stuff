import { planningHistory, dmeFacts } from "../src/app/lib/dme-history.mjs";
import fs from "node:fs";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import JSZip from "jszip";
import { Category, AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";
import { measure } from "../src/app/lib/spatial.mjs";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { stages } from "../src/app/lib/catalog.mjs";
const read = (key) => JSON.parse(fs.readFileSync("data/dme-" + key + ".json"));
const lines = read("lines"),
  jewar = read("jewar"),
  bridge = read("dv11");
const mapUrl = "https://kaamchaluhai.in/c/delhi-mumbai-expressway/";
const govt =
  "https://sansad.in/getFile/annex/270/AU3756_OAh9Wz.pdf?source=pqars";
const records = [...read("spurs"), ...read("north"), ...read("south")];
const project = "expressway/delhi-mumbai";
const extra = "VM-18-18A";
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const line = (points) =>
  "<LineString><tessellate>1</tessellate><coordinates>" +
  points.map((p) => p.join(",")).join(" ") +
  "</coordinates></LineString>";
const styles = { completed: "ff5a7308", uc: "ff126dc8", proposed: "ffd86731" };
const header =
  '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Delhi–Mumbai Expressway</name><description>54 packages and a separate proposed extension. Generalized geography from NHAI via Kaam Chalu Hai, Jewar technical schedules and © OpenStreetMap contributors (ODbL) via OpenFreeMap. Not for navigation. Dates refer to cited records.</description>' +
  Object.entries(styles)
    .map(
      ([k, v]) =>
        '<Style id="' +
        k +
        '"><LineStyle><color>' +
        v +
        "</color><width>5</width></LineStyle></Style>",
    )
    .join("");
const footer = "</Document></kml>";
const components = [],
  layers = [],
  folders = new Map();
function geometry(r) {
  const n = Number(r.id.slice(3));
  const i =
    {
      JEWAR: -1,
      JAIPUR: 31,
      "VM-15A": 49,
      "DND-01": 50,
      "DND-02": 51,
      "DND-03": 52,
    }[r.id] ?? (r.id.startsWith("DV") ? n - 1 : n + 31);
  const source = lines[i];
  if (r.id === "JEWAR")
    return {
      g: jewar.geometry,
      note: jewar.properties.notes,
      url: jewar.properties.source,
    };
  if (r.id === extra)
    return {
      g: { type: "Point", coordinates: r.start },
      note: "Verified starting point only. The proposed alignment and internal division are unconfirmed.",
      url: r.sources.at(-1),
    };
  const coordinates = r.id === "DV-11" ? bridge.coordinates : r.coordinates;
  if (coordinates)
    return {
      g: { type: "LineString", coordinates },
      note: bridge.notes,
      url: bridge.source,
    };
  return {
    g: source.geometry,
    note: "Generalized NHAI line via Kaam Chalu Hai. Package limits are approximate.",
    url: mapUrl,
    ref: source.ref,
    condition: source.note,
  };
}
for (const [index, r] of records.entries()) {
  r.events = planningHistory(r.id, r.events);
  const { g, note, url, ref, condition } = geometry(r);
  const name = r.id + " · " + r.name;
  const component = project + "/" + r.id.toLowerCase();
  const length =
    r.lengthKm ?? (r.id === "DND-02" ? 25.38 : Math.abs(r.endKm - r.startKm));
  const facts = [
    ["Builder", r.contractor],
    ["Reported progress", r.progress],
    ["Chainage", r.startKm + " → " + r.endKm + " km"],
    ["Contract award", r.costCr ? "₹" + r.costCr + " crore" : null],
    ["Cost", r.cost],
  ]
    .filter((a) => a[1])
    .map(([label, value]) => ({ label, value }));
  if (ref && r.id.startsWith("VM-"))
    r.events.push({
      date: "2026-12-07",
      title: "NHAI Data Lake tracker · " + condition,
      source: "https://kaamchaluhai.in/p/" + ref + "/",
      planned: false,
    });
  const verified = r.verified || r.events.at(-1).date;
  const sources = [
    ...new Set(
      [...r.sources, url, ...r.events.map((e) => e.source)].filter(Boolean),
    ),
  ];
  const description = [r.notes, note].filter(Boolean).join(" ");
  const text = [
    stages[r.status],
    ...facts.map((f) => f.label + " · " + f.value),
    "Length · " + length + " km",
    description,
    "",
    "History",
    ...r.events.map(
      (e) =>
        e.date +
        " · " +
        e.title +
        (e.planned ? " (planned)" : "") +
        " " +
        e.source,
    ),
    "",
    "Sources",
    ...sources,
  ].join("\n");
  const shape =
    g.type === "Point"
      ? "<Point><coordinates>" +
        g.coordinates.join(",") +
        "</coordinates></Point>"
      : g.type === "LineString"
        ? line(g.coordinates)
        : "<MultiGeometry>" +
          g.coordinates.map(line).join("") +
          "</MultiGeometry>";
  const placemark =
    "<Placemark><name>" +
    escape(name) +
    "</name><styleUrl>#" +
    r.status +
    "</styleUrl><description><![CDATA[" +
    escape(text).replaceAll("\n", "<br/>") +
    "]]></description><ExtendedData>" +
    Object.entries({
      id: r.id,
      builder: r.contractor,
      stage: stages[r.status],
      progress: r.progress,
      lengthKm: length,
      verified,
      geometrySource: url,
    })
      .map(
        ([k, v]) =>
          '<Data name="' + k + '"><value>' + escape(v) + "</value></Data>",
      )
      .join("") +
    "</ExtendedData>" +
    shape +
    "</Placemark>";
  const group =
    r.id === extra
      ? "Proposed extension"
      : r.id.startsWith("DV-")
        ? "Delhi–Vadodara"
        : r.id.startsWith("VM-")
          ? "Vadodara–Mumbai and spur"
          : "Connecting roads";
  if (!folders.has(group)) folders.set(group, []);
  folders.get(group).push(placemark);
  components.push({
    _id: component,
    name,
    project,
    description,
    officialKm: length,
    verified,
    facts,
    source: r.sources[0],
    events: r.id === extra ? r.events : [],
    sources,
  });
  if (r.id === extra) continue;
  const parsed = await parseMap(
    "part.kml",
    Buffer.from(header + placemark + footer),
  );
  const geometryData = {
    geojson: parsed.geojson,
    stationsGeojson: parsed.stationsGeojson,
  };
  const derived = measure(geometryData);
  if (!derived.metrics.km || !r.contractor || !r.events.length)
    throw Error(name);
  layers.push({
    _id: (index + 1).toString(16).padStart(24, "d"),
    project,
    component,
    category: "expressway",
    name,
    status: r.status === "uc" ? "u/c" : r.status,
    filename: "delhi-mumbai.kmz",
    events: r.events,
    verified,
    ...geometryData,
    ...derived,
  });
}
if (
  layers.length !== 54 ||
  new Set(layers.map((l) => l.fingerprint)).size !== 54
)
  throw Error("Expected 54 distinct routes");
const zip = new JSZip();
zip.file(
  "doc.kml",
  header +
    [...folders]
      .map(
        ([name, marks]) =>
          "<Folder><name>" + name + "</name>" + marks.join("") + "</Folder>",
      )
      .join("") +
    footer,
);
const bytes = await zip.generateAsync({
  type: "nodebuffer",
  compression: "DEFLATE",
});
const parsed = await parseMap("delhi-mumbai.kmz", bytes);
console.log("line parts", parsed.geojson.features.length);
if (
  parsed.geojson.features.length !==
  layers.reduce((n, l) => n + l.geojson.features.length, 0)
)
  throw Error("Round trip failed");
if (!process.argv.includes("--check"))
  fs.writeFileSync("public/delhi-mumbai.kmz", bytes);
console.log(
  layers.length,
  "routes,",
  layers.filter((l) => l.status === "completed").length,
  "completed,",
  records.reduce((n, r) => n + r.events.length, 0),
  "events",
);
const entries = [
  [
    Category,
    [
      {
        _id: "expressway",
        name: "Expressways",
        projectLabel: "Expressway",
        componentLabel: "Package",
      },
    ],
  ],
  [
    AtlasProject,
    [
      {
        _id: project,
        category: "expressway",
        role: "route",
        authority: "NHAI",
        name: "Delhi–Mumbai Expressway",
        shortName: "DME",
        officialKm: 1445,
        source: govt,
        description:
          "54 construction packages including connecting roads. One further proposed extension is listed separately. Mapped distances are approximate. Construction status and traffic access can differ. Open a package for its builder, progress and history.",
        facts: [
          ...dmeFacts,
          { label: "Mapped packages", value: "54" },
          {
            label: "Completed stage",
            value: String(
              layers.filter((l) => l.status === "completed").length,
            ),
          },
        ],
      },
    ],
  ],
  [Component, components],
  [Layer, layers],
];
for (const c of components) c.role = "package";
export const snapshot = { projects: entries[1][1], components, layers };
if (process.argv.includes("--replace-local")) {
  const uri = "mongodb://127.0.0.1:27018/atlas_demo?directConnection=true";
  await mongoose.connect(uri, { autoCreate: false, autoIndex: false });
  try {
    const db = mongoose.connection.db;
    if (db.databaseName !== "atlas_demo") throw Error("Wrong database");
    for (const [model, rows] of entries)
      for (const row of rows) {
        row.revision = randomUUID();
        await new model(row).validate();
      }
    for (const c of await db.listCollections().toArray())
      if (!c.name.startsWith("system."))
        await db.collection(c.name).deleteMany({});
    for (const [model, rows] of entries) await model.insertMany(rows);
    console.log("Replaced local atlas_demo contents");
  } finally {
    await mongoose.disconnect();
  }
}
