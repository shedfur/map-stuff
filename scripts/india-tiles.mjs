// Convert Survey of India state polygons into a basemap, retaining all islands.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { once } from "node:events";
import { topology } from "topojson-server";
import { mesh } from "topojson-client";
import geojsonvt from "geojson-vt";
import vtpbf from "vt-pbf";

const input = readFileSync(process.argv[2]);
if (
  createHash("sha256").update(input).digest("hex") !==
  "4de6e915a208e8dd04691737dc9095792298f18f37af9780d56adc67e9a0f93b"
)
  throw Error(
    "Unexpected SOI_States.geojsonl. Review the source before updating the basemap.",
  );
const features = input
  .toString()
  .trim()
  .split("\n")
  .map((line) => {
    const f = JSON.parse(line);
    f.properties = { name: f.properties.STATE_C };
    return f;
  });
const states = { type: "FeatureCollection", features };
const topo = topology({ states });
const coast = mesh(topo, topo.objects.states, (a, b) => a === b);
const options = { maxZoom: 10, tolerance: 2, indexMaxZoom: 5 };
const polygons = new geojsonvt(states, options);
const outline = new geojsonvt(coast, options);
const x = (lon, n) => Math.floor(((lon + 180) * n) / 360);
const y = (lat, n) =>
  Math.floor(
    ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * n) / 2,
  );
for (let z = 0; z <= options.maxZoom; z++) {
  const n = 2 ** z;
  for (let i = x(67, n); i <= x(98, n); i++)
    for (let j = y(38, n); j <= y(6, n); j++) {
      const states = polygons.getTile(z, i, j);
      const india = outline.getTile(z, i, j);
      const layers = {};
      if (states?.features.length) layers.states = states;
      if (india?.features.length) layers.india = india;
      if (!Object.keys(layers).length) continue;
      const data = gzipSync(vtpbf.fromGeojsonVt(layers, { version: 2 }));
      if (
        !process.stdout.write(
          [z, i, j, data.toString("base64")].join(" ") + "\n",
        )
      )
        await once(process.stdout, "drain");
    }
}
