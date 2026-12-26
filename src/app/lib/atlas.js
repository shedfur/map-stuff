import dbConnect from "./dbConnect";
import { Category, AtlasProject, Component } from "../../../models/atlas";
import Layer from "../../../models/project";
import Group from "../../../models/projectGroup";
import { catalog } from "./catalog.mjs";

export async function readCatalog() {
  await dbConnect();
  const results = await Promise.all([
    Category.find().lean(),
    AtlasProject.find().lean(),
    Component.find().lean(),
    Layer.find(
      { removed: { $ne: true } },
      "-geojson -stationsGeojson -stations -fingerprint",
    )
      .sort({ uploadedAt: -1 })
      .lean(),
    Group.find().lean(),
  ]);
  return JSON.parse(JSON.stringify(catalog(...results)));
}
