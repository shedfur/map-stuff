import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { km, measure } from "../src/app/lib/spatial.mjs";
import { atYear } from "../src/app/lib/insights.mjs";

const read = (name) => JSON.parse(readFileSync("data/" + name + ".json"));
const records = read("mahsr");
const id = "high-speed-rail/mahsr";
const layers = read("public-atlas").layers.filter((l) => l.project === id);
test("MAHSR has one connected alignment across eight civil packages", async () => {
  const parsed = await parseMap("mahsr.kmz", readFileSync("public/mahsr.kmz"));
  assert.equal(parsed.skipped, 0);
  assert.equal(layers.length, 8);
  assert.deepEqual(
    parsed.geojson.features,
    layers.flatMap((l) => l.geojson.features),
  );
  const stops = parsed.stationsGeojson.features;
  assert.deepEqual(
    stops,
    layers.flatMap((l) => l.stationsGeojson.features),
  );
  assert.deepEqual(
    stops.map((f) => f.properties.name),
    [
      "Mumbai BKC",
      "Thane",
      "Virar",
      "Boisar",
      "Vapi",
      "Bilimora",
      "Surat",
      "Bharuch",
      "Vadodara",
      "Anand/Nadiad",
      "Ahmedabad",
      "Sabarmati",
    ],
  );
  const { metrics } = measure(parsed);
  assert.ok(Math.abs(metrics.km - records.officialKm) < 3);
  assert.equal(metrics.regions.MAHARASHTRA.count, 4);
  assert.equal(metrics.regions.GUJARAT.count, 8);
  assert.ok(metrics.regions["DADRA & NAGAR HAVELI & DAMAN & DIU"].km > 0);
  for (const [i, l] of layers.entries()) {
    assert.equal(l.component, id + "/c-" + (i + 1));
    const coords = l.geojson.features[0].geometry.coordinates;
    if (i)
      assert.deepEqual(
        coords[0],
        layers[i - 1].geojson.features[0].geometry.coordinates.at(-1),
      );
    const span =
      Math.min(records.limits[i + 1], 508) - Math.max(records.limits[i], 0);
    assert.ok(Math.abs(l.metrics.km / span - 1) < 0.02);
    let previous = -1;
    for (const stop of l.stationsGeojson.features) {
      assert.equal(stop.properties.Builder, records.civil[i].builder);
      assert.equal(stop.properties.Package, records.civil[i].code);
      const distances = coords.map((p) => km(p, stop.geometry.coordinates));
      const index = distances.indexOf(Math.min(...distances));
      assert.ok(index > previous);
      previous = index;
    }
  }
  assert.equal(atYear(layers, 2019).length, 0);
  assert.equal(atYear(layers, 2023).length, 8);
});
test("Specialist awards reference civil sections without duplicating geometry", () => {
  const codes = new Set();
  for (const row of [...records.civil, ...records.contracts]) {
    assert.ok(row.builder && row.scope && !codes.has(row.code));
    codes.add(row.code);
    assert.equal(new URL(row.source).protocol, "https:");
    for (const n of row.sections || [])
      assert.equal(records.civil[n - 1].code, "C-" + n);
  }
});
