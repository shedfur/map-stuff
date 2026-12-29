import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { join } from "node:path";
import states from "../../../data/states.json" with { type: "json" };
const names = Object.keys(states);
const bucket = (y) => Math.floor(y * 100);
let index;
// Read full precision polygon edges once, indexed by latitude for ray casting.
function boundaries() {
  if (index) return index;
  const bytes = gunzipSync(readFileSync(join(process.cwd(), "data/edges.gz")));
  const edges = new Float64Array(
    bytes.buffer,
    bytes.byteOffset,
    bytes.length / 8,
  );
  const bands = [];
  for (let i = 0; i < edges.length; i += 5) {
    const a = bucket(edges[i + 2]),
      b = bucket(edges[i + 4]);
    for (let j = Math.min(a, b); j <= Math.max(a, b); j++)
      (bands[j] ??= []).push(i);
  }
  return (index = { bands, edges });
}
export function locate([x, y]) {
  const { bands, edges: e } = boundaries();
  const inside = new Uint8Array(names.length);
  for (const i of bands[bucket(y)] || []) {
    const a = e[i + 2],
      b = e[i + 4];
    if (
      a > y !== b > y &&
      x < e[i + 1] + ((y - a) * (e[i + 3] - e[i + 1])) / (b - a)
    )
      inside[e[i]] ^= 1;
  }
  return names[inside.indexOf(1)];
}
const rad = Math.PI / 180;
export function km([x, y], [u, v]) {
  const h =
    Math.sin(((v - y) * rad) / 2) ** 2 +
    Math.cos(y * rad) * Math.cos(v * rad) * Math.sin(((u - x) * rad) / 2) ** 2;
  return 12742.0176 * Math.asin(Math.min(1, Math.sqrt(h)));
}
function split([x, y], [u, v], add) {
  const { bands, edges: e } = boundaries();
  const dx = u - x,
    dy = v - y,
    cuts = new Set([0, 1]);
  for (
    let j = Math.max(0, bucket(Math.min(y, v)));
    j <= Math.min(bands.length, bucket(Math.max(y, v)));
    j++
  )
    for (const i of bands[j] || []) {
      const a = e[i + 1] - x,
        b = e[i + 2] - y,
        c = e[i + 3] - e[i + 1],
        d = e[i + 4] - e[i + 2];
      const det = dx * d - dy * c;
      if (!det) continue;
      const t = (a * d - b * c) / det,
        s = (a * dy - b * dx) / det;
      if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.add(t);
    }
  const point = (t) => [x + dx * t, y + dy * t];
  let last = 0;
  for (const t of Array.from(cuts).sort((a, b) => a - b)) {
    if (t > last) add(locate(point((t + last) / 2)), km(point(last), point(t)));
    last = t;
  }
}
export function measure({ geojson, stationsGeojson }) {
  const regions = {},
    stations = [],
    parts = [];
  const area = (key) => (regions[key] ??= { km: 0, count: 0 });
  let length = 0;
  for (const { geometry: g, properties } of geojson.features) {
    for (const line of g.type === "LineString"
      ? [g.coordinates]
      : g.coordinates) {
      const a = JSON.stringify(line),
        b = JSON.stringify([...line].reverse());
      parts.push(a < b ? a : b);
      if (properties?.role === "proposal-sketch") {
        for (const point of line) {
          const region = locate(point);
          if (region) area(region);
        }
        continue;
      }
      for (let i = 1; i < line.length; i++)
        split(line[i - 1], line[i], (key, n) => {
          length += n;
          if (key) area(key).km += n;
        });
    }
  }
  for (const f of stationsGeojson?.features || []) {
    const center = f.geometry.coordinates,
      key = locate(center);
    if (f.properties?.role === "proposal-reference") {
      if (key) area(key);
      parts.push(JSON.stringify(center));
      continue;
    }
    if (key) area(key).count++;
    stations.push({
      name: String(f.properties?.name || "Unnamed station"),
      center,
    });
    parts.push(JSON.stringify(center));
  }
  return {
    metrics: { km: length, count: stations.length, regions },
    stations,
    fingerprint: createHash("sha256")
      .update(JSON.stringify(parts.sort()))
      .digest("hex"),
  };
}
