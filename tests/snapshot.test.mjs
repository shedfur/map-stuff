import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { catalog, scopeFor } from "../src/app/lib/catalog.mjs";

test("public research snapshot covers all three datasets", () => {
  const { projects, components, layers } = JSON.parse(
    readFileSync("data/public-atlas.json", "utf8"),
  );
  const data = catalog([], projects, components, layers, []);
  assert.equal(projects.length, 15);
  assert.equal(components.length, 100);
  assert.equal(layers.length, 150);
  assert.equal(scopeFor(data, "metros/delhi").layers.length, 55);
  assert.equal(scopeFor(data, "expressway/delhi-mumbai").layers.length, 54);
  for (const layer of layers) {
    assert.match(layer._id, /^[a-f0-9]{24}$/);
    assert.match(layer.revision, /^snapshot-[a-f0-9]{16}$/);
    assert.ok(scopeFor(data, layer.component || layer.project));
    assert.ok(layer.geojson || layer.stationsGeojson);
  }
});
