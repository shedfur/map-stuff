import { MongoClient } from "mongodb";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const local = process.argv.includes("--local");
const uri = local
  ? "mongodb://127.0.0.1:27018/atlas_demo?directConnection=true"
  : process.env.ATLAS_MONGODB_URI;
assert(local || uri?.startsWith("mongodb+srv://"), "Supply ATLAS_MONGODB_URI");
const { contracts, sources } = JSON.parse(
  readFileSync("data/dmrc-contracts.json", "utf8"),
);
const rows = contracts.map(({ source, ...row }) => ({
  _id: row.package || "blue-branch-afcons-2009-10",
  ...row,
  sourceUrl: sources[source],
}));
assert.equal(new Set(rows.map((r) => r._id)).size, rows.length);
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000 });
try {
  await client.connect();
  const db = client.db();
  assert.equal(db.databaseName, local ? "atlas_demo" : "test");
  const lines = [
    ...new Set(rows.flatMap((r) => [r.line, ...(r.otherLines || [])])),
  ];
  assert.equal(
    await db
      .collection("components")
      .countDocuments({ _id: { $in: lines }, project: "metros/delhi" }),
    lines.length,
    "Missing parent lines",
  );
  const collection = db.collection("dmrcContracts");
  const expected = new Map(rows.map((r) => [r._id, r]));
  async function verify() {
    const saved = await collection
      .find({ _id: { $in: [...expected.keys()] } })
      .toArray();
    for (const row of saved) assert.deepEqual(row, expected.get(row._id));
    return saved.length;
  }
  const existing = await verify();
  const result = await collection.bulkWrite(
    rows.map((row) => ({
      updateOne: {
        filter: { _id: row._id },
        update: { $setOnInsert: row },
        upsert: true,
      },
    })),
  );
  const verified = await verify();
  assert.equal(verified, rows.length);
  console.log({
    database: db.databaseName,
    lines: lines.length,
    existing,
    inserted: result.upsertedCount,
    verified,
  });
} finally {
  await client.close();
}
