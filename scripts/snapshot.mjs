import { createHash } from "node:crypto";
import { writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";

const verify = process.argv.includes("--check");
// Run only the generators' validation paths, without imports or KMZ writes.
process.argv.splice(2, Infinity, "--check");
const data = { projects: [], components: [], layers: [] };
for (const name of ["dme", "upeida", "dmrc", "mahsr", "msrdc"]) {
  const { snapshot } = await import(`./${name}.mjs`);
  for (const key of Object.keys(data)) data[key].push(...snapshot[key]);
}
for (const rows of Object.values(data))
  assert.equal(new Set(rows.map((r) => String(r._id))).size, rows.length);
for (const layer of data.layers) {
  delete layer.fingerprint;
  layer.revision =
    "snapshot-" +
    createHash("sha256")
      .update(JSON.stringify(layer))
      .digest("hex")
      .slice(0, 16);
}
const file = "data/public-atlas.json";
const json = JSON.stringify(data) + "\n";
if (verify)
  assert(
    readFileSync(file, "utf8") === json,
    "Regenerate with node scripts/snapshot.mjs",
  );
else writeFileSync(file, json);
console.log(Object.values(data).map((rows) => rows.length));
