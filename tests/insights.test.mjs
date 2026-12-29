import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { atYear, summarize } from "../src/app/lib/insights.mjs";
import { locate, measure, km } from "../src/app/lib/spatial.mjs";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { themeStyle } from "../src/app/components/map/basemap.mjs";
test("state boundary crossing splits distance and stations without duplication", () => {
  const a = [77.2, 28.6],
    b = [77.42, 28.63];
  assert.equal(locate(a), "DELHI");
  const g = {
    geojson: {
      features: [{ geometry: { type: "LineString", coordinates: [a, b] } }],
    },
    stationsGeojson: { features: [{ geometry: { coordinates: b } }] },
  };
  const m = measure(g);
  assert.equal(m.metrics.regions["UTTAR PRADESH"].count, 1);
  assert.ok(m.metrics.regions.DELHI.km > 1);
  assert.ok(Math.abs(m.metrics.km - km(a, b)) < 0.01);
  assert.ok(
    Math.abs(
      Object.values(m.metrics.regions).reduce((n, v) => n + v.km, 0) -
        m.metrics.km,
    ) < 0.001,
  );
  g.geojson.features[0].geometry.coordinates.reverse();
  assert.equal(m.fingerprint, measure(g).fingerprint);
});
test("year end excludes undated layers and totals count shared geometry once", () => {
  const r = {
    _id: "a",
    events: [
      { date: "2031-02-01", status: "completed", planned: true },
      { date: "2022-06-01", status: "uc" },
    ],
    metrics: { km: 50, count: 3 },
  };
  const rows = [r, r, { _id: "b" }];
  assert.equal(atYear(rows, 2019).length, 0);
  assert.equal(summarize(atYear(rows, 2023)).byStage.uc, 50);
  assert.equal(summarize(atYear(rows, 2032)).planned, 1);
  assert.equal(summarize(rows).missing, 1);
});
test("all themes retain the local boundary archive and selectable routes", () => {
  for (const theme of ["light", "dark", "minimal", "satellite"]) {
    const style = themeStyle("http://localhost", theme);
    assert.match(style.sources.india.url, /india.pmtiles/);
    assert.equal(style.layers.find((l) => l.id === "states").source, "india");
    assert.ok(!style.layers.some((l) => l.id === "selected-state"));
    assert.ok(style.layers.find((l) => l.id === "focus"));
  }
});
test("54 package KMZ includes builder, history and separate extension marker", async () => {
  const bytes = readFileSync("public/delhi-mumbai.kmz");
  const xml = await (
    await JSZip.loadAsync(bytes)
  )
    .file("doc.kml")
    .async("string");
  assert.equal(xml.match(/<Placemark>/g).length, 55);
  assert.equal(xml.match(/name="builder"/g).length, 55);
  assert.equal(xml.match(/History/g).length, 55);
  const data = await parseMap("expressway.kmz", bytes);
  assert.equal(data.stationsGeojson.features.length, 1);
  assert.ok(data.geojson.features.length >= 54);
});
