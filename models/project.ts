// models/Project.ts
import mongoose from "mongoose";

const ProjectSchema = new mongoose.Schema(
  {
    revision: String,
    verified: String,
    officialKm: Number,
    events: [Object],
    name: String,
    slug: {
      type: String,
      index: true,
    },
    geojson: {
      type: Object,
      required: true,
    },
    stationsGeojson: {
      type: Object,
      required: false,
    },
    category: {
      type: String,
      required: true,
      index: true,
    },
    status: {
      type: String,
      required: true,
      enum: ["u/c", "proposed", "completed"],
    },
    project: { type: String, ref: "AtlasProject", index: true },
    component: { type: String, ref: "Component" },
    filename: String,
    removed: Boolean,
    metrics: Object,
    stations: [Object],
    fingerprint: String,
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { minimize: false },
);

export default mongoose.models.Project ||
  mongoose.model("Project", ProjectSchema);
