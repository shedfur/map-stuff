import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import JSZip from "jszip";
const input = readFileSync(process.argv[2]);
if (
  createHash("sha256").update(input).digest("hex") !==
  "4de6e915a208e8dd04691737dc9095792298f18f37af9780d56adc67e9a0f93b"
)
  throw Error("Unexpected SOI data");
const states = {},
  edges = [];
for (const line of input.toString().trim().split("\n")) {
  const {
    properties: { STATE_C: name },
    geometry: g,
  } = JSON.parse(line);
  const b = (states[name] ??= [180, 90, -180, -90]);
  const id = Object.keys(states).indexOf(name);
  for (const polygon of g.type === "Polygon" ? [g.coordinates] : g.coordinates)
    for (const ring of polygon) {
      for (let i = 1; i < ring.length; i++) {
        const [x, y] = ring[i];
        b[0] = Math.min(b[0], x);
        b[1] = Math.min(b[1], y);
        b[2] = Math.max(b[2], x);
        b[3] = Math.max(b[3], y);
        edges.push(id, ...ring[i - 1].slice(0, 2), x, y);
      }
    }
}
writeFileSync("data/states.json", JSON.stringify(states, null, 2));
writeFileSync(
  "data/edges.gz",
  gzipSync(Buffer.from(new Float64Array(edges).buffer)),
);
const zip = await JSZip.loadAsync(readFileSync(process.argv[3]));
const cities = (await zip.file("cities1000.txt").async("string"))
  .split("\n")
  .map((l) => l.split("\t"))
  .filter((a) => a[8] === "IN")
  .sort((a, b) => b[14] - a[14])
  .map((a) => [a[2], +a[5], +a[4], a[1], a[3]]);
writeFileSync("data/cities.json", JSON.stringify(cities));
