import test from "node:test";
import assert from "node:assert/strict";
import JSZip from "jszip";
import { parseMap } from "../src/app/components/map/parse.mjs";
import { optimize } from "../src/app/lib/geometry.mjs";
import { catalog, scopeFor } from "../src/app/lib/catalog.mjs";

test("legacy groups and standalone uploads retain their paths and membership", () => {
  const data = catalog(
    [],
    [],
    [],
    [
      { _id: "a", category: "high speed rail", name: "one.kml", status: "u/c" },
      { _id: "b", category: "metros", name: "Blue.kmz", status: "completed" },
    ],
    [{ name: "MAHSR", projects: ["a"] }],
  );
  assert.deepEqual(
    scopeFor(data, "high-speed-rail/mahsr").layers.map((l) => l.status),
    ["uc"],
  );
  assert.equal(scopeFor(data, "metros/blue").layers[0]._id, "b");
  assert.equal(scopeFor(data, "metros/missing"), null);
});
test("projects and components never fall back to all layers", () => {
  const data = catalog(
    [],
    [
      { _id: "metros/delhi", category: "metros" },
      { _id: "metros/empty", category: "metros" },
    ],
    [{ _id: "metros/delhi/blue", project: "metros/delhi" }],
    [{ _id: "a", project: "metros/delhi", category: "metros" }],
    [],
  );
  assert.equal(scopeFor(data, "metros/delhi").layers.length, 1);
  assert.deepEqual(scopeFor(data, "metros/empty").layers, []);
  assert.deepEqual(scopeFor(data, "metros/delhi/blue").layers, []);
});
test("KMZ combines multiple documents and retains station details", async () => {
  const archive = new JSZip();
  const kml = (g) =>
    "<kml><Placemark><name>Central</name>" + g + "</Placemark></kml>";
  archive.file(
    "doc.kml",
    kml(
      "<LineString><coordinates>77,21,1 77,21,0 78,20,0</coordinates></LineString>",
    ),
  );
  archive.file(
    "nested/stops.KML",
    kml("<Point><coordinates>77,21,1</coordinates></Point>"),
  );
  const result = await parseMap(
    "test.KMZ",
    await archive.generateAsync({ type: "nodebuffer" }),
  );
  assert.equal(result.stationsGeojson.features[0].properties.name, "Central");
  assert.deepEqual(result.geojson.features[0].geometry.coordinates, [
    [77, 21],
    [78, 20],
  ]);
});
test("station-only files work and bad coordinates are rejected", () => {
  const feature = (coordinates) => ({
    geometry: { type: "Point", coordinates },
  });
  assert.equal(optimize([feature([0, 0])]).stationsGeojson.features.length, 1);
  assert.throws(() => optimize([feature([77, 91])]));
  assert.throws(() => optimize([]));
});
test("dense route payload shrinks while retaining every distinct 2D point", () => {
  const coordinates = Array.from({ length: 10000 }, (_, i) => [
    77.123456789 + i / 1e5,
    23.123456789 + i / 1e5,
    0,
  ]);
  const raw = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "LineString", coordinates },
        properties: {},
      },
    ],
  };
  const result = optimize(raw.features).geojson;
  const bytes = (data) => Buffer.byteLength(JSON.stringify(data));
  console.log("Route JSON bytes", bytes(raw), "→", bytes(result));
  assert.equal(
    result.features[0].geometry.coordinates.length,
    coordinates.length,
  );
  assert.ok(bytes(result) < bytes(raw));
});
