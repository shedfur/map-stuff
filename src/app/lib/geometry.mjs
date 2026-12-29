const collection = () => ({ type: "FeatureCollection", features: [] });

function point(coords) {
  if (
    !Array.isArray(coords) ||
    !Number.isFinite(coords[0]) ||
    !Number.isFinite(coords[1]) ||
    Math.abs(coords[0]) > 180 ||
    Math.abs(coords[1]) > 90
  )
    throw Error("Invalid longitude or latitude");
  return coords.slice(0, 2).map((n) => Math.round(n * 1e6) / 1e6);
}
function line(coords) {
  const result = [];
  for (const pair of coords) {
    const p = point(pair);
    const prev = result.at(-1);
    if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) result.push(p);
  }
  if (result.length < 2) throw Error("A line needs two distinct points");
  return result;
}

// Keep map coordinates to six decimals. Route styling comes from the layer status.
export function optimize(features) {
  const geojson = collection(),
    stationsGeojson = collection();
  let skipped = 0;
  function append(geometry, properties) {
    const { type, coordinates: c } = geometry || {};
    if (type === "GeometryCollection")
      return geometry.geometries.forEach((g) => append(g, properties));
    if (type === "MultiPoint")
      return c.forEach((coords) =>
        append({ type: "Point", coordinates: coords }, properties),
      );
    if (type === "Point") {
      stationsGeojson.features.push({
        type: "Feature",
        properties: properties || {},
        geometry: { type, coordinates: point(c) },
      });
    } else if (type === "LineString" || type === "MultiLineString") {
      const coordinates = type === "LineString" ? line(c) : c.map(line);
      if (!coordinates.length) throw Error("Empty route");
      geojson.features.push({
        type: "Feature",
        properties: properties?.role === "proposal-sketch" ? { role: "proposal-sketch" } : {},
        geometry: { type, coordinates },
      });
    } else skipped++;
  }
  for (const f of features) append(f.geometry, f.properties);
  if (!geojson.features.length && !stationsGeojson.features.length)
    throw Error("No routes or stations found");
  return { geojson, stationsGeojson, skipped };
}
