import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import JSZip from "jszip";
import mongoose from "mongoose";
import { Category, AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";

const localDir = join(process.cwd(), ".atlas-local");
import { catalog, slugify } from "../src/app/lib/catalog.mjs";
import { parseMap } from "../src/app/components/map/parse.mjs";

const projects = [
  [
    "high-speed-rail/mahsr",
    "Mumbai–Ahmedabad High-Speed Rail",
    "MAHSR",
    "Compare two sections of a western rail corridor.",
  ],
  [
    "high-speed-rail/delhi-varanasi",
    "Delhi–Varanasi High-Speed Rail",
    "Delhi–Varanasi",
    "Explore a proposed alignment across the Gangetic plain.",
  ],
  [
    "metros/delhi",
    "Delhi Metro",
    "Delhi",
    "Switch individual lines on and off around central Delhi.",
  ],
  [
    "metros/bengaluru",
    "Bengaluru Metro",
    "Bengaluru",
    "Explore east–west and north–south connections.",
  ],
  [
    "expressway/delhi-mumbai",
    "Delhi–Mumbai Expressway",
    "Delhi–Mumbai",
    "Compare packages north and south of Kota.",
  ],
  [
    "expressway/chennai-bengaluru",
    "Chennai–Bengaluru Expressway",
    "Chennai–Bengaluru",
    "A sample highway linking two southern cities.",
  ],
];
// Illustrative waypoints and stages, not surveyed alignments or progress reports.
const routes = [
  [
    0,
    "Maharashtra",
    "u/c",
    "Mumbai–Palghar",
    [
      [72.86, 19.06, "Mumbai"],
      [72.99, 19.2, "Thane"],
      [72.92, 19.37],
      [72.76, 19.69, "Palghar"],
      [72.81, 20.2],
    ],
  ],
  [
    0,
    "Gujarat",
    "u/c",
    "Vapi–Ahmedabad",
    [
      [72.81, 20.2],
      [72.92, 20.38, "Vapi"],
      [72.97, 20.96, "Navsari"],
      [72.87, 21.17, "Surat"],
      [73, 21.71, "Bharuch"],
      [73.18, 22.3, "Vadodara"],
      [72.93, 22.56, "Anand"],
      [72.61, 23.03, "Ahmedabad"],
    ],
  ],
  [
    1,
    null,
    "proposed",
    "Delhi–Varanasi",
    [
      [77.25, 28.56, "Delhi"],
      [77.52, 28.35],
      [78.03, 27.18, "Agra"],
      [79.02, 26.78],
      [80.33, 26.45, "Kanpur"],
      [80.94, 26.83, "Lucknow"],
      [81.84, 25.44, "Prayagraj"],
      [82.98, 25.32, "Varanasi"],
    ],
  ],
  [
    2,
    "Blue Line",
    "completed",
    "Dwarka–Noida",
    [
      [77.02, 28.59, "Dwarka"],
      [77.075, 28.62, "Janakpuri"],
      [77.14, 28.65],
      [77.219, 28.633, "Rajiv Chowk"],
      [77.26, 28.62],
      [77.32, 28.57, "Noida"],
    ],
  ],
  [
    2,
    "Yellow Line",
    "completed",
    "North–South",
    [
      [77.14, 28.74, "Samaypur"],
      [77.2, 28.69],
      [77.23, 28.66, "Kashmere Gate"],
      [77.219, 28.633, "Rajiv Chowk"],
      [77.21, 28.55, "Hauz Khas"],
      [77.16, 28.48],
      [77.07, 28.46, "Gurugram"],
    ],
  ],
  [
    2,
    "Blue Line",
    "proposed",
    "Eastern extension",
    [
      [77.32, 28.57],
      [77.37, 28.56, "Sector East"],
      [77.46, 28.52, "East Terminal"],
    ],
  ],
  [
    3,
    "Purple Line",
    "completed",
    "East–West",
    [
      [77.47, 12.91, "Kengeri"],
      [77.54, 12.96],
      [77.572, 12.976, "Majestic"],
      [77.61, 12.975, "MG Road"],
      [77.69, 12.99],
      [77.75, 12.995, "Whitefield"],
    ],
  ],
  [
    3,
    "Green Line",
    "u/c",
    "Southern section",
    [
      [77.572, 12.976, "Majestic"],
      [77.58, 12.94],
      [77.57, 12.91, "South Park"],
      [77.54, 12.86, "South Terminal"],
    ],
  ],
  [
    4,
    "Northern package",
    "completed",
    "Delhi–Kota",
    [
      [77.07, 28.44],
      [77.1, 27.97],
      [76.72, 27.45],
      [76.47, 26.87],
      [76.32, 26.25],
      [75.9, 25.18],
    ],
  ],
  [
    4,
    "Southern package",
    "u/c",
    "Kota–Mumbai",
    [
      [75.9, 25.18],
      [75.19, 24.12],
      [75.03, 23.31],
      [74.26, 22.76],
      [73.33, 22.33],
      [73.1, 21.2],
      [73.05, 20.18],
      [72.95, 19.18],
    ],
  ],
  [
    5,
    null,
    "proposed",
    "Chennai–Bengaluru",
    [
      [80.15, 13.03],
      [79.87, 12.98],
      [79.36, 12.97],
      [78.75, 13.08],
      [78.15, 13.14],
      [77.74, 13.05],
    ],
  ],
];

const dir = join(localDir, "kmz");
await mkdir(dir, { recursive: true });
const entries = [];
for (const [key, name, points] of [
  ["airports", "Airports", [[77.1, 28.55, "Terminal"]]],
  ["ports", "Ports", [[72.91, 18.95, "Harbour"]]],
  [
    "waterways",
    "Waterways",
    [
      [88.32, 22.55],
      [88.13, 22.05],
    ],
  ],
  [
    "industry",
    "Industrial corridors",
    [
      [73.7, 18.6],
      [73.96, 18.1],
    ],
  ],
  [
    "power",
    "Power infrastructure",
    [
      [77.62, 13],
      [78.2, 13.2],
    ],
  ],
]) {
  entries.push(["category", key, { name, projectLabel: "Project" }]);
  routes.push([projects.length, "", "proposed", name + " sample", points]);
  projects.push([
    key + "/sample",
    name + " demonstration",
    name,
    "Illustrative data only",
  ]);
}
for (const c of catalog([], [], [], [], []).categories) {
  entries.push([
    "category",
    c._id,
    {
      ...c,
      description:
        "Local sample data. Alignments, stations and construction stages are illustrative.",
    },
  ]);
}
for (const [_id, name, shortName, description] of projects) {
  entries.push([
    "project",
    _id,
    {
      name,
      shortName,
      category: _id.split("/")[0],
      description,
      facts: [{ label: "Data source", value: "Illustrative KMZ" }],
    },
  ]);
}
const components = new Set();
for (const [index, [n, part, status, name, points]] of routes.entries()) {
  const project = projects[n][0];
  const component = part ? project + "/" + slugify(part) : "";
  if (part && !components.has(component)) {
    components.add(component);
    entries.push([
      "component",
      component,
      {
        project,
        name: part,
        description: "Sample section of " + projects[n][1] + ".",
      },
    ]);
  }
  const filename =
    project.split("/")[1] + "-" + slugify(name.replaceAll("–", "-")) + ".kmz";
  const line = points.map(([x, y]) => x + "," + y + ",0").join(" ");
  const stops = points
    .filter((p) => p[2])
    .map(
      ([x, y, label]) =>
        `<Placemark><name>${label}</name><description>Sample station</description><Point><coordinates>${x},${y},0</coordinates></Point></Placemark>`,
    )
    .join("");
  const zip = new JSZip();
  zip.file(
    "doc.kml",
    `<?xml version="1.0" encoding="UTF-8"?><kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Demo · ${name}</name>${points.length > 1 ? "<Placemark><name>" + name + "</name><LineString><coordinates>" + line + "</coordinates></LineString></Placemark>" : ""}${stops}</Document></kml>`,
  );
  const bytes = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
  });
  await writeFile(join(dir, filename), bytes);
  const { geojson, stationsGeojson } = await parseMap(filename, bytes);
  entries.push([
    "layer",
    (index + 1).toString(16).padStart(24, "0"),
    {
      name,
      project,
      category: project.split("/")[0],
      component,
      status,
      filename,
      geojson,
      stationsGeojson,
      events: [
        { date: "2019-01-01", title: "Demo proposal", status: "proposed" },
        {
          date: status === "proposed" ? "2028-01-01" : "2022-01-01",
          title: "Demo construction",
          status: "uc",
          planned: status === "proposed",
        },
        {
          date: status === "completed" ? "2024-01-01" : "2031-01-01",
          title: "Demo opening",
          status: "completed",
          planned: status !== "completed",
        },
      ],
      uploadedAt: new Date(),
    },
  ]);
}

// The demo import must never follow the application's production URI.
const models = {
  category: Category,
  project: AtlasProject,
  component: Component,
  layer: Layer,
};
await mongoose.connect(
  "mongodb://127.0.0.1:27018/atlas_demo?directConnection=true",
  {
    serverSelectionTimeoutMS: 4000,
  },
);
try {
  let added = 0;
  for (const [kind, id, fields] of entries) {
    const model = models[kind];
    if (await model.exists({ _id: id })) continue;
    await model.create({ ...fields, _id: id });
    added++;
  }
  console.log(
    `Generated ${routes.length} KMZs in ${dir}. Added ${added} records to atlas_demo.`,
  );
} finally {
  await mongoose.disconnect();
}
