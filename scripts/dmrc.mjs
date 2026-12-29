import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { measure } from "../src/app/lib/spatial.mjs";
import { importLocal } from "./import-local.mjs";

const read = (name) => JSON.parse(readFileSync("data/dmrc-" + name + ".json"));
const lines = read("lines"),
  sections = read("sections");
const verified = "2026-12-26",
  project = "metros/delhi",
  category = "metros";
const history = "https://delhimetrorail.com/pages/en/present-network";
const map =
  "https://delhimetroroute.in/wp-content/uploads/2026/12/delhi-metro-network-map-dmrc-nmrc-ncrtc.pdf";
const reports = "https://backend.delhimetrorail.com/documents/";
const statusReport = reports + "12024/Project-Status-September-2026.pdf";
const stationList =
  reports + "6248/Delhi-Metro-Phases-IV-Approved-Corridors.pdf";
const study = reports + "7524/SIA_Nov26_2024.pdf";
const press = "https://delhimetrorail.com/pages/en/pressrelease_details/";
const plans =
  "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2026/feb/doc2026225804901.pdf";
const trial =
  "https://www.psuconnect.in/psu-news/delhi-cm-flags-off-magenta-line-extension-trial-run/70032";
const news = {
  "2026-06-24": press + "dmrc-commences-work-at-central-secretariat-station",
  "2026-07-09":
    "https://indianexpress.com/article/cities/delhi/work-on-12-3-km-delhi-metro-corridor-between-inderlok-and-indraprastha-begins-10779675/",
  "2025-12-12": press + "dmrc-begins-the-construction-work-on-lajpat-nagar",
  "2025-12-24": plans,
  "2022-03-29": reports + "3502/DMRC_Annaul_Report_2021-22_Lowres.pdf#page=10",
  "2026-09-30": statusReport,
};
const additional = {
  red: [study, reports + "9287/RFP-DMRCPB-41.pdf#page=122"],
  magenta: [
    trial,
    study,
    press +
      "magenta-line-to-become-longest-delhi-metro-corrido?article_id=441252172.0",
  ],
  pink: [
    "https://unfoldwire.com/delhi-metros-phase-iv-va-corridors-to-be-completed-by-2030-trials-on-tughlakabad-aerocity-line-from-mid-2027/",
  ],
  "golden-11": [study],
};
const credit =
  "Rail traces and station locations © OpenStreetMap contributors (ODbL). Planned and construction geometry is approximate.";
const osm = "https://www.openstreetmap.org/copyright";
const projectRow = {
  _id: project,
  name: "Delhi Metro",
  shortName: "DMRC",
  category,
  verified,
  officialKm: 374.466,
  description:
    "Delhi Metro Rail Corporation · 10 operating lines plus two Golden lines under construction. Official length covers passenger service. Dashed and dotted extensions are indicative. " +
    credit,
  facts: [
    {
      label: "Operating stations",
      value: "271 line entries including interchanges",
    },
    { label: "Official length basis", value: "August 2026 network map" },
  ],
  source: history,
  sources: [history, map, statusReport, stationList, plans, osm],
};
const components = [],
  layers = [],
  folders = [];
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const tag = (k, s) => "<" + k + ">" + esc(s) + "</" + k + ">";
const kml = (body) =>
  '<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document>' +
  tag("name", "Delhi Metro · DMRC") +
  tag("description", credit) +
  body +
  "</Document></kml>";
const linesFor = new Map();
for (const row of sections)
  for (const [name] of row.stations) {
    if (!linesFor.has(name)) linesFor.set(name, new Set());
    if (!row.status || row.status === "completed")
      linesFor.get(name).add(row.line);
  }
const lineName = (slug) => lines.find(([id]) => id === slug)[2];
const check = process.argv.includes("--check");
async function save(file, body, subset) {
  const zip = new JSZip();
  zip.file("doc.kml", kml(body), { date: new Date(verified + "T00:00:00Z") });
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
  const parsed = await parseMap(file, bytes);
  for (const key of ["geojson", "stationsGeojson"])
    assert.deepEqual(
      parsed[key].features,
      subset.flatMap((l) => l[key].features),
    );
  if (!check) writeFileSync("public/" + file, bytes);
}
if (!check) mkdirSync("public/dmrc", { recursive: true });
for (const [
  slug,
  number,
  name,
  color,
  officialKm,
  expected,
  description,
] of lines) {
  const component = project + "/" + slug + "-line";
  const filename = slug + "-line.kmz";
  const marks = [],
    sources = new Set([map, history, osm, ...(additional[slug] || [])]);
  const rows = sections.filter((s) => s.line === slug);
  const abgr = "ff" + color.slice(5) + color.slice(3, 5) + color.slice(1, 3);
  const style =
    '<Style id="' +
    slug +
    '"><LineStyle>' +
    tag("color", abgr) +
    "<width>4</width></LineStyle><IconStyle>" +
    tag("color", abgr) +
    "<scale>0.6</scale></IconStyle></Style>";
  for (const s of rows) {
    const status = s.status || "completed",
      open = status === "completed";
    const stage = open
      ? "Operational"
      : status === "uc"
        ? "Under construction"
        : "Proposed";
    const source = news[s.date] || history;
    const title = open
      ? "Passenger service opened"
      : s.date === "2026-09-30"
        ? "September report · " + stage
        : s.date === "2025-12-24"
          ? "Cabinet approval"
          : "Construction commenced";
    const events = [{ date: s.date, title, status, source }];
    if (s.date === "2025-12-24")
      events.push({
        date: "2026-03-08",
        title: "Foundation stone laid",
        source: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2352859",
        status,
      });
    if (s.title.startsWith("Krishna Park Extension"))
      events.push({
        date: "2026-12-26",
        title: "Trial runs started · passenger service pending",
        source: trial,
        status,
      });
    for (const e of events) sources.add(e.source);
    if (!open) sources.add(stationList);
    const trace = s.osm ? "https://www.openstreetmap.org/" + s.osm : s.trace;
    const sectionName = name + " · " + s.title;
    function mark(label, geometry, fields) {
      return (
        "<Placemark>" +
        tag("name", label) +
        tag("styleUrl", "#" + slug) +
        "<ExtendedData>" +
        Object.entries(fields)
          .map(
            ([k, v]) => '<Data name="' + k + '">' + tag("value", v) + "</Data>",
          )
          .join("") +
        "</ExtendedData>" +
        geometry +
        "</Placemark>"
      );
    }
    const props = { Line: name, Status: stage };
    const track = s.coordinates.length
      ? mark(
          sectionName,
          "<LineString><tessellate>1</tessellate>" +
            tag(
              "coordinates",
              s.coordinates.map((p) => p.join(",")).join(" "),
            ) +
            "</LineString>",
          { ...props, Trace: trace },
        )
      : "";
    const points = s.stations
      .map(([stop, x, y]) => {
        const links = [...linesFor.get(stop)]
          .filter((k) => k !== slug)
          .map(lineName);
        const details = { ...props };
        if (links.length)
          details[open ? "Interchange" : "Connecting lines"] =
            links.join(" · ");
        if (!open) details.Location = "Approximate";
        return mark(
          stop,
          "<Point>" + tag("coordinates", x + "," + y) + "</Point>",
          details,
        );
      })
      .join("");
    const folder =
      "<Folder>" +
      tag("name", stage + " · " + s.title) +
      tag(
        "description",
        [
          s.note,
          trace,
          ...events.map((e) => e.date + " · " + e.title + " " + e.source),
          credit,
        ]
          .filter(Boolean)
          .join("\n"),
      ) +
      track +
      points +
      "</Folder>";
    marks.push(folder);
    const { geojson, stationsGeojson, skipped } = await parseMap(
      filename + ".kml",
      Buffer.from(kml(style + folder)),
    );
    assert.equal(skipped, 0);
    const derived = measure({ geojson, stationsGeojson });
    assert.equal(derived.metrics.count, s.stations.length);
    assert(derived.metrics.km > 0 || derived.metrics.count > 0);
    layers.push({
      _id: createHash("sha256")
        .update(component + "/" + s.title)
        .digest("hex")
        .slice(0, 24),
      category,
      project,
      component,
      verified,
      name: sectionName,
      filename,
      status: status === "uc" ? "u/c" : status,
      events,
      geojson,
      stationsGeojson,
      ...derived,
    });
  }
  const subset = layers.filter((l) => l.component === component);
  const operating = subset.filter((l) => l.status === "completed");
  const count = operating.reduce((sum, l) => sum + l.metrics.count, 0);
  assert.equal(count, expected, name);
  const facts = [
    { label: "Line", value: number },
    { label: "Operating stops", value: String(count) },
  ];
  if (number === "10" || number === "11")
    facts.push({
      label: "Phase IV length",
      value: number === "10" ? "23.622 km" : "8.385 km",
    });
  components.push({
    _id: component,
    project,
    name,
    shortName: "Line " + number,
    description,
    verified,
    officialKm: officialKm || undefined,
    facts,
    source: map,
    sources: [...sources],
  });
  const folder =
    style + "<Folder>" + tag("name", name) + marks.join("") + "</Folder>";
  folders.push(folder);
  await save("dmrc/" + filename, folder, subset);
}
assert.equal(new Set(layers.map((l) => l.fingerprint)).size, layers.length);
await save("dmrc.kmz", folders.join(""), layers);
projectRow.role = "network";
for (const c of components) c.role = "route";
await importLocal(
  [
    ["project", AtlasProject, [projectRow]],
    ["component", Component, components],
    ["layer", Layer, layers],
  ],
  category,
  "DMRC research snapshot",
);
export const snapshot = { projects: [projectRow], components, layers };
