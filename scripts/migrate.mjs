import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { measure } from "../src/app/lib/spatial.mjs";
import { Category, AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";
const apply = process.argv.includes("--apply");
if (!process.env.MONGODB_URI) throw Error("Set MONGODB_URI explicitly");
await mongoose.connect(process.env.MONGODB_URI, {
  autoCreate: false,
  autoIndex: false,
});
try {
  const history = mongoose.connection.db.collection("atlasHistory");
  for (const [kind, model] of Object.entries({
    category: Category,
    project: AtlasProject,
    component: Component,
    layer: Layer,
  })) {
    let count = 0;
    for await (const row of model.find({}).lean().cursor()) {
      const revision = row.revision || randomUUID();
      const derived = kind === "layer" && !row.metrics ? measure(row) : {};
      if (
        row.revision &&
        !derived.metrics &&
        (await history.findOne({ _id: revision }, { projection: { _id: 1 } }))
      )
        continue;
      count++;
      if (!apply) continue;
      const snapshot = { ...row, ...derived, revision };
      await history.updateOne(
        { _id: revision },
        {
          $setOnInsert: {
            date: row.updatedAt || row.uploadedAt || new Date(),
            target: String(row._id),
            kind,
            snapshot,
            summary: "Original record",
          },
        },
        { upsert: true },
      );
      await model.updateOne(
        { _id: row._id, revision: row.revision ?? null },
        { $set: { ...derived, revision } },
        { timestamps: false },
      );
    }
    console.log(apply ? "Applied" : "Would migrate", kind, count);
  }
} finally {
  await mongoose.disconnect();
}
