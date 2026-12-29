import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import snapshot from "../data/public-atlas.json" with { type: "json" };
import inventory from "../data/msrdc.json" with { type: "json" };
import { catalog, scopeFor } from "../src/app/lib/catalog.mjs";
import { atYear, updates } from "../src/app/lib/insights.mjs";
import { includeResearch } from "../src/app/lib/research.mjs";
import { measure } from "../src/app/lib/spatial.mjs";
import { parseMap } from "../src/app/components/map/parse.mjs";

const read = (name) => parseMap(name, readFileSync("public/" + name));
const data = catalog(
  [],
  snapshot.projects,
  snapshot.components,
  snapshot.layers,
  [],
);
test("MSRDC archives preserve geometry, package boundaries and indicative roles", async () => {
  const lines = [];
  for (const p of inventory) {
    const layer = await read("msrdc/" + p.slug + ".kmz");
    assert.equal(layer.stationsGeojson.features.length, 0);
    const features = layer.geojson.features;
    const rows = scopeFor(data, "expressway/" + p.slug).layers;
    assert.deepEqual(
      features,
      rows.flatMap((l) => l.geojson.features),
    );
    const { metrics } = measure(layer);
    if (p.sections[0].sketch) assert.equal(metrics.km, 0);
    else assert(Math.abs(metrics.km / p.km - 1) < 0.04);
    let start = 0;
    for (const section of p.sections) {
      const n = section.packages?.length || 1;
      for (let i = start + 1; i < start + n; i++)
        assert.deepEqual(
          features[i - 1].geometry.coordinates.at(-1),
          features[i].geometry.coordinates[0],
        );
      start += n;
    }
    assert.equal(features.length, start);
    lines.push(...features);
  }
  assert.deepEqual((await read("msrdc.kmz")).geojson.features, lines);
  assert.equal(scopeFor(data, "msrdc").layers.length, 73);
  assert.equal(
    scopeFor(data, "expressway/pune-ring-road").layers.filter(
      (l) => l.status === "proposed",
    ).length,
    2,
  );
});
test("older live catalogs receive MSRDC metadata and planning dates once", () => {
  const live = catalog(
    [],
    [{ _id: "expressway/delhi-mumbai", category: "expressway" }],
    [],
    [
      {
        _id: "old",
        component: "expressway/delhi-mumbai/dv-01",
        project: "expressway/delhi-mumbai",
        category: "expressway",
        events: [],
      },
    ],
    [],
  );
  includeResearch(live, snapshot);
  includeResearch(live, snapshot);
  assert.equal(live.layers.length, 74);
  assert.equal(live.layers[0].events.length, 1);
  assert.equal(live.layers[1].geojson, undefined);
  assert.equal(scopeFor(live, "msrdc").layers.length, 73);
});
test("Delhi–Mumbai planning distinguishes earlier southern work, later links and the revised extension", () => {
  const layers = scopeFor(data, "expressway/delhi-mumbai").layers;
  assert.equal(atYear(layers, 2007).length, 0);
  assert.equal(atYear(layers, 2008).length, 13);
  assert.equal(atYear(layers, 2015).length, 17);
  assert.equal(
    atYear(layers, 2018).filter(
      (l) => l.component.includes("/dv-") && l.status === "proposed",
    ).length,
    31,
  );
  assert(!atYear(layers, 2018).some((l) => l.component.endsWith("/jewar")));
  assert.equal(
    updates({ projects: [], layers }).filter((e) => e.date === "2018-04-16")
      .length,
    1,
  );
  const ext = data.components.find((c) => c._id.endsWith("/vm-18-18a"));
  assert.equal(ext.events[0].date, "2015-01-31");
  assert.equal(ext.events.find((e) => e.status).date, "2026-03-23");
});
