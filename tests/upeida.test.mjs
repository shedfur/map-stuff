import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { measure } from "../src/app/lib/spatial.mjs";

const inventory = JSON.parse(readFileSync("data/upeida.json"));
const read = (file) => parseMap(file, readFileSync("public/" + file));
test("UPEIDA archives match published lengths and preserve package continuity", async () => {
  const combined = await read("upeida.kmz");
  const lines = [];
  for (const p of inventory.operational) {
    const data = await read("upeida/" + p.slug + ".kmz");
    const parts = data.geojson.features;
    assert.equal(parts.length, p.chainage.length - 1);
    const { metrics } = measure(data);
    assert(Math.abs(metrics.km / p.km - 1) < 0.01, p.slug);
    assert(metrics.regions["UTTAR PRADESH"].km > p.km * 0.98);
    for (const [i, f] of parts.entries()) {
      if (i)
        assert.deepEqual(
          parts[i - 1].geometry.coordinates.at(-1),
          f.geometry.coordinates[0],
        );
      const expected = p.lengths?.[i] ?? p.chainage[i + 1] - p.chainage[i];
      assert(
        Math.abs(
          measure({ geojson: { features: [f] } }).metrics.km / expected - 1,
        ) < 0.01,
      );
    }
    lines.push(...parts);
  }
  assert.equal(lines.length, 33);
  assert.deepEqual(combined.geojson.features, lines);
});
test("proposal references add no stations or mileage", async () => {
  const points = [];
  const cities = JSON.parse(readFileSync("data/cities.json"));
  for (const p of inventory.proposals) {
    const data = await read("upeida/" + p.slug + ".kmz");
    assert.equal(data.stationsGeojson.features.length, p.places.length);
    assert.equal(data.geojson.features.length, 0);
    assert.deepEqual(
      data.stationsGeojson.features.map((f) => f.geometry.coordinates),
      p.places.map((place) => cities.find(([name]) => name === place).slice(1, 3)),
      "Expressway proposals only use town markers",
    );
    const { metrics, stations } = measure(data);
    assert.equal(metrics.km, 0);
    assert.equal(metrics.count, 0);
    assert.deepEqual(stations, []);
    assert(metrics.regions["UTTAR PRADESH"]);
    points.push(...data.stationsGeojson.features);
  }
  assert.equal(inventory.proposals.length, 8);
  assert.deepEqual((await read("upeida.kmz")).stationsGeojson.features, points);
});
