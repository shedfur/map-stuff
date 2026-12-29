import mongoose from "mongoose";

const info = {
  revision: String,
  verified: String,
  officialKm: Number,
  events: [Object],
  _id: String, // Stable public path, unique within its parent
  name: { type: String, required: true },
  shortName: String,
  description: String,
  facts: [{ _id: false, label: String, value: String }],
  source: String,
  sources: [String],
};

const category = new mongoose.Schema(
  {
    ...info,
    projectLabel: String,
    componentLabel: String,
    color: String,
  },
  { timestamps: true },
);
const project = new mongoose.Schema(
  {
    ...info,
    role: { type: String, enum: ["network", "route"] },
    authority: String,
    category: { type: String, ref: "Category", required: true },
  },
  { timestamps: true },
);
const component = new mongoose.Schema(
  {
    ...info,
    role: { type: String, enum: ["route", "package"] },
    project: { type: String, ref: "AtlasProject", required: true },
  },
  { timestamps: true },
);

export const Category =
  mongoose.models.Category || mongoose.model("Category", category);
export const AtlasProject =
  mongoose.models.AtlasProject || mongoose.model("AtlasProject", project);
export const Component =
  mongoose.models.Component || mongoose.model("Component", component);
