import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { catalog } from "../src/app/lib/catalog.mjs";
import { Category } from "../models/atlas.ts";

export async function importLocal(entries, category, summary) {
  for (const [kind, model, rows] of entries) {
    assert.equal(new Set(rows.map((r) => r._id)).size, rows.length);
    for (const row of rows) await new model(row).validate();
    console.log(kind, rows.length);
  }
  if (
    process.argv.includes("--insert-local") &&
    !process.argv.includes("--check")
  ) {
    await mongoose.connect(
      "mongodb://127.0.0.1:27018/atlas_demo?directConnection=true",
      { autoCreate: false, autoIndex: false },
    );
    try {
      const db = mongoose.connection.db;
      assert.equal(db.databaseName, "atlas_demo");
      if (!(await Category.exists({ _id: category }))) {
        const defaultCategory = catalog([], [], [], [], []).categories.find(
          (c) => c._id === category,
        );
        assert(defaultCategory, "Unknown category " + category);
        await new Category(defaultCategory).validate();
        entries.unshift(["category", Category, [defaultCategory]]);
      }
      const history = db.collection("atlasHistory");
      for (const [, model, rows] of entries)
        for (const row of rows) {
          const existing = await model.findById(row._id).lean();
          if (existing)
            for (const k of [
              "name",
              "category",
              "project",
              "component",
              "fingerprint",
            ])
              assert.equal(
                existing[k],
                row[k],
                "Conflicting record " + row._id,
              );
        }
      let count = 0;
      for (const [kind, model, rows] of entries)
        for (const row of rows) {
          if (await model.exists({ _id: row._id })) continue;
          const revision = randomUUID();
          const record = new model({ ...row, revision });
          await history.insertOne({
            _id: revision,
            kind,
            target: row._id,
            date: new Date(),
            snapshot: record.toObject(),
            summary: summary,
          });
          await record.save();
          count++;
        }
      console.log("Inserted", count);
    } finally {
      await mongoose.disconnect();
    }
  }
}
