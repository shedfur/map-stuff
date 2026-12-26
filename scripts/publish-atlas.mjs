import assert from "node:assert/strict";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { Category, AtlasProject, Component } from "../models/atlas.ts";
import Layer from "../models/project.ts";
import { snapshot as dme } from "./dme.mjs";
import { snapshot as upeida } from "./upeida.mjs";
import { snapshot as dmrc } from "./dmrc.mjs";

const uri = process.env.ATLAS_MONGODB_URI;
assert(uri?.startsWith("mongodb+srv://"), "Set ATLAS_MONGODB_URI privately");
const groups = [
  [AtlasProject, [...dme.projects, ...upeida.projects, ...dmrc.projects]],
  [Component, [...dme.components, ...upeida.components, ...dmrc.components]],
  [Layer, [...dme.layers, ...upeida.layers, ...dmrc.layers]],
];
for (const [, rows] of groups) {
  assert.equal(new Set(rows.map((r) => String(r._id))).size, rows.length);
}
await mongoose.connect(uri, { autoCreate: false, autoIndex: false });
try {
  const db = mongoose.connection.db;
  console.log("Connected to database", db.databaseName);
  const category = new Category({ _id: "expressway", name: "Expressways", shortName: "Expressways", projectLabel: "Expressway", componentLabel: "Package" });
  const all = [[Category,[{_id:"expressway",name:"Expressways",shortName:"Expressways",projectLabel:"Expressway",componentLabel:"Package"}]],...groups];
  for (const [Model, rows] of all) for (const raw of rows) {
    const row = {...raw, revision: randomUUID()};
    await new Model(row).validate();
    const old = await Model.findById(row._id).lean();
    if (old) for (const key of ["name","category","project","component","fingerprint"])
      assert.equal(old[key], row[key], `Conflict at ${row._id} (${key})`);
  }
  for (const [Model, rows] of all) {
    const records=rows.map(raw=>new Model({...raw,revision:randomUUID()}));
    if(records.length) await Model.insertMany(records,{ordered:true});
    console.log(Model.collection.collectionName, {inserted:records.length});
  }
} finally { await mongoose.disconnect(); }
