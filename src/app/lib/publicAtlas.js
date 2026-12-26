import snapshot from "../../../data/public-atlas.json";
import { catalog } from "./catalog.mjs";
import { readCatalog } from "./atlas";

export const snapshotLayers = snapshot.layers;

export async function readPublicCatalog() {
  try {
    return await readCatalog();
  } catch (error) {
    if (process.env.NODE_ENV !== "production") throw error;
    console.warn("Public atlas unavailable. Serving research snapshot.");
    const layers = snapshotLayers.map(
      ({ geojson, stationsGeojson, stations, ...metadata }) => metadata,
    );
    return {
      ...catalog([], snapshot.projects, snapshot.components, layers, []),
      snapshot: true,
    };
  }
}
