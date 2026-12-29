// Upgrade only the old public town markers. Admin revisions stay intact.
export function publicGeometry(layer, snapshot) {
  const points = layer.stationsGeojson?.features;
  if (
    layer.geojson?.features?.length ||
    !points?.length ||
    !points.every((f) => f.properties?.role === "proposal-reference")
  )
    return layer;
  const match = snapshot.find((row) => row._id === String(layer._id));
  if (match?.geojson?.features[0]?.properties?.role !== "proposal-sketch")
    return layer;
  return { ...layer, geojson: match.geojson, stationsGeojson: match.stationsGeojson };
}
