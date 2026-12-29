import { publicGeometry } from "../src/app/lib/proposal.mjs";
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
  assert.equal(inventory.proposals.length, 8);
  for (const p of inventory.proposals) {
    const data = await read("upeida/" + p.slug + ".kmz");
    assert.equal(data.stationsGeojson.features.length, 0);
    assert.equal(data.geojson.features.length, 1);
    const [feature] = data.geojson.features;
    assert.equal(feature.properties.role, "proposal-sketch");
    assert.deepEqual(feature.geometry.coordinates, p.sketch);
    const { metrics } = measure(data);
    assert.equal(metrics.km, 0);
    assert.equal(metrics.count, 0);
    assert(metrics.regions["UTTAR PRADESH"]);
    lines.push(feature);
  }
  assert.deepEqual(combined.geojson.features, lines);
  assert.equal(combined.stationsGeojson.features.length, 0);
});

test("public geometry upgrades legacy references and respects edited routes", () => {
  const { layers } = JSON.parse(readFileSync("data/public-atlas.json"));
  const sketches = layers.filter(
    (l) =>
      inventory.proposals.some((p) => l.project === "expressway/" + p.slug) &&
      l.geojson.features[0]?.properties?.role === "proposal-sketch",
  );
  assert.equal(sketches.length, 8);
  for (const row of sketches) {
    const legacy = {
      _id: row._id,
      revision: "live",
      geojson: { features: [] },
      stationsGeojson: {
        features: [{ properties: { role: "proposal-reference" } }],
      },
    };
    const result = publicGeometry(legacy, layers);
    assert.equal(result.geojson, row.geojson);
    assert.equal(result.revision, "live");
    assert.equal(result.stationsGeojson.features.length, 0);
    const edited = { ...legacy, geojson: { features: [{}] } };
    assert.equal(publicGeometry(edited, layers), edited);
  }
});
