import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PMTiles } from "pmtiles";
import { atlasStyle } from "../src/app/components/map/basemap.mjs";

test("the only administrative map source is the local Survey of India archive", () => {
  const { layers, sources } = atlasStyle("https://example.com");
  assert.equal(
    sources.india.url,
    "pmtiles://https://example.com/india.pmtiles",
  );
  assert.equal(layers.find((l) => l.id === "national").source, "india");
  assert.equal(layers.find((l) => l.id === "states").source, "india");
  assert.ok(!layers.some((l) => l["source-layer"] === "boundary"));
  assert.ok(!Object.values(sources).some((s) => s.type === "raster"));
});

test("the locally served archive contains national and state tiles", async () => {
  const bytes = readFileSync(
    new URL("../public/india.pmtiles", import.meta.url),
  );
  const archive = new PMTiles({
    getKey: () => "local-archive",
    getBytes: async (start, length) => ({
      data: Uint8Array.from(bytes.subarray(start, start + length)).buffer,
    }),
  });
  const header = await archive.getHeader();
  assert.equal(header.maxZoom, 10);
  assert.equal(header.numAddressedTiles, 4100);
  const world = await archive.getZxy(0, 0, 0);
  const text = new TextDecoder().decode(world.data);
  assert.match(text, /states/);
  assert.match(text, /india/);
  for (const name of ["LADAKH", "JAMMU AND KASHMIR", "ARUNACHAL PRADESH"])
    assert.ok(text.includes(name), name);
});
