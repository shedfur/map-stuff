import mongoose from "mongoose";
import { lineAwards } from "./metroContracts.mjs";
import directions from "../../../data/dmrc-contract-order.json";
import awards from "../../../data/dmrc-contracts.json";
import snapshot from "../../../data/public-atlas.json";
import { catalog } from "./catalog.mjs";
import { readCatalog } from "./atlas";

export const snapshotLayers = snapshot.layers;

const bundled = awards.contracts.map(({ source, ...row }) => ({
  ...row,
  sourceUrl: awards.sources[source],
}));

function linkContracts(components, rows) {
  return components.map((line) =>
    line.project === "metros/delhi"
      ? { ...line, contracts: lineAwards(rows, line._id, directions[line._id]) }
      : line,
  );
}

export async function readPublicCatalog({ includeContracts = false } = {}) {
  try {
    const data = await readCatalog();
    if (
      includeContracts &&
      data.projects.some((p) => p._id === "metros/delhi")
    ) {
      const rows = await mongoose.connection.db
        .collection("dmrcContracts")
        .find(
          {
            line: {
              $in: data.components
                .filter((c) => c.project === "metros/delhi")
                .map((c) => c._id),
            },
          },
          {
            projection: {
              _id: 0,
              line: 1,
              package: 1,
              contractor: 1,
              category: 1,
              otherLines: 1,
              scope: 1,
              awarded: 1,
              crore: 1,
              page: 1,
              note: 1,
              sourceUrl: 1,
            },
          },
        )
        .sort({ line: 1, awarded: 1 })
        .toArray();
      data.components = linkContracts(
        data.components,
        rows.length ? rows : bundled,
      );
    }
    return data;
  } catch (error) {
    if (process.env.NODE_ENV !== "production") throw error;
    console.warn("Public atlas unavailable. Serving research snapshot.");
    const layers = snapshotLayers.map(
      ({ geojson, stationsGeojson, stations, ...metadata }) => metadata,
    );
    return {
      ...catalog(
        [],
        snapshot.projects,
        includeContracts
          ? linkContracts(snapshot.components, bundled)
          : snapshot.components,
        layers,
        [],
      ),
      snapshot: true,
    };
  }
}
