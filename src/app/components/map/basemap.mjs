const zoom = (...stops) => ["interpolate", ["linear"], ["zoom"], ...stops];
const font = ["Noto Sans Regular"];
const empty = () => ({
  type: "geojson",
  data: { type: "FeatureCollection", features: [] },
});
const context = (id, sourceLayer, type, paint, extra = {}) => ({
  id,
  type,
  source: "context",
  "source-layer": sourceLayer,
  paint,
  ...extra,
});
const boost = ["number", ["feature-state","boost"],0]
const routeWidth=zoom(3,["*",2,["+",1,boost]],8,["*",3.8,["+",1,boost]],16,["*",8,["+",1,boost]])
const lineColor = fallback => ["coalesce", ["get","color"], fallback];
const highSpeedStop = ["==", ["get", "highSpeed"], true];
const metroStop = ["all", ["has", "color"], ["!", highSpeedStop]];
const transfer = ["==",["get","interchange"],true];
const route = (id, color, dash) => ({
  id,
  type: "line",
  source: "routes",
  filter: ["==", ["get", "stage"], id],
  layout: { "line-cap": "round", "line-join": "round" },
  paint: {
    "line-color": lineColor(color),
    "line-width": routeWidth,
    "line-opacity":["number",["feature-state","opacity"],1],
    ...(dash && { "line-dasharray": dash }),
  },
});
const labelPaint = {
  "text-color": "#374f5c",
  "text-halo-color": "#fff",
  "text-halo-width": 1.6,
};
export const routes = ["completed", "uc", "proposed"];
export const indiaBounds = [
  [68, 6.7],
  [97.5, 37.2],
];

// Political geography comes exclusively from the local Survey of India tiles.
// OpenMapTiles supplies physical features, transport and settlement names.
export function atlasStyle(origin) {
  return {
    version: 8,
    glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: {
      india: {
        type: "vector",
        url: "pmtiles://" + origin + "/india.pmtiles",
        attribution:
          'Boundaries © <a href="https://onlinemaps.surveyofindia.gov.in/">Survey of India</a> via <a href="https://github.com/ramSeraph/indian_admin_boundaries/releases/tag/states">Indian Open Maps</a>',
      },
      context: {
        type: "vector",
        url: "https://tiles.openfreemap.org/planet",
        attribution:
          '<a href="https://openfreemap.org/">OpenFreeMap</a> © <a href="https://openmaptiles.org/">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
      routes: {...empty(),promoteId:"layerId"},
      stations: empty(),
    },
    layers: [
      {
        id: "background",
        type: "background",
        paint: { "background-color": "#e9e7e1" },
      },
      {
        id: "land",
        type: "fill",
        source: "india",
        "source-layer": "states",
        paint: { "fill-color": "#fcfaf4" },
      },
      context(
        "green",
        "landcover",
        "fill",
        { "fill-color": "#cee4cd", "fill-opacity": zoom(4, 0.18, 11, 0.68) },
        {
          filter: [
            "in",
            ["get", "class"],
            ["literal", ["wood", "grass", "farmland"]],
          ],
        },
      ),
      context(
        "built",
        "landuse",
        "fill",
        { "fill-color": "#e7e5df", "fill-opacity": 0.65 },
        { minzoom: 8, filter: ["==", ["get", "class"], "residential"] },
      ),
      context("water", "water", "fill", { "fill-color": "#bcdde9" }),
      context(
        "rivers",
        "waterway",
        "line",
        { "line-color": "#abd6e8", "line-width": zoom(6, 0.4, 16, 3) },
        { minzoom: 6 },
      ),
      context(
        "buildings",
        "building",
        "fill",
        { "fill-color": "#d8d5d0" },
        { minzoom: 14 },
      ),
      context(
        "roads",
        "transportation",
        "line",
        { "line-width": zoom(8, 0.3, 14, 2, 18, 9), "line-color": "#fff" },
        {
          minzoom: 9,
          filter: [
            "in",
            ["get", "class"],
            ["literal", ["minor", "service", "secondary", "tertiary", "path"]],
          ],
        },
      ),
      context(
        "highways",
        "transportation",
        "line",
        {
          "line-width": zoom(6, 0.35, 12, 1.8, 17, 7),
          "line-color": "#e4c596",
        },
        {
          minzoom: 6,
          filter: [
            "in",
            ["get", "class"],
            ["literal", ["motorway", "trunk", "primary"]],
          ],
        },
      ),
      context(
        "rail",
        "transportation",
        "line",
        {
          "line-color": "#b5b6b5",
          "line-width": zoom(8, 0.45, 16, 2),
          "line-dasharray": [3, 2],
        },
        { minzoom: 8, filter: ["==", ["get", "class"], "rail"] },
      ),
      {
        id: "states",
        type: "line",
        source: "india",
        "source-layer": "states",
        paint: {
          "line-color": "#a5a8a2",
          "line-width": zoom(3, 0.55, 10, 1.4),
          "line-opacity": 0.8,
        },
      },
      {
        id: "national",
        type: "line",
        source: "india",
        "source-layer": "india",
        paint: {
          "line-color": "#536471",
          "line-width": zoom(3, 1.25, 10, 2.5),
        },
      },
      route("proposed", "#3167d8", [0.7, 1.9]),
      route("uc", "#c86d12", [2.5, 1.9]),
      route("completed", "#08735a"),
      context("streets", "transportation_name", "symbol", labelPaint, {
        minzoom: 13,
        layout: {
          "symbol-placement": "line",
          "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
          "text-font": font,
          "text-size": 11,
        },
      }),
      context("places", "place", "symbol", labelPaint, {
        filter: [
          "step",
          ["zoom"],
          ["==", ["get", "class"], "city"],
          7,
          ["in", ["get", "class"], ["literal", ["city", "town"]]],
          11,
          [
            "in",
            ["get", "class"],
            ["literal", ["city", "town", "village", "suburb", "neighbourhood"]],
          ],
        ],
        layout: {
          "text-field": ["coalesce", ["get", "name:en"], ["get", "name"]],
          "text-font": font,
          "text-size": zoom(3, 11, 9, 14, 16, 16),
          "text-padding": 8,
          "symbol-sort-key": ["coalesce", ["get", "rank"], 20],
        },
      }),
      {
        id: "stations",
        source: "stations",
        type: "circle",
        minzoom: 5,
        paint: {
          "circle-radius": zoom(5, ["case",metroStop,0.5,3], 10, ["case",transfer,3.8,metroStop,1.9,5], 14, ["case",transfer,6.5,5.5]),
          "circle-stroke-width": zoom(5,["case",metroStop,0,1.6],10,["case",transfer,1.6,metroStop,0.8,1.6],14,2),
          "circle-stroke-color": ["case",transfer,"#22334a","white"],
          "circle-color": ["case",transfer,"white",lineColor([
            "match",
            ["get", "stage"],
            "completed",
            "#08735a",
            "uc",
            "#c86d12",
            "#3167d8",
          ])],
        },
      },
      {
        id: "station-names",
        filter: ["any", highSpeedStop, ["all", ["!",metroStop], [">=",["zoom"],8]], [">=",["zoom"],11.5],["all",transfer,[">=",["zoom"],10.5]]],
        source: "stations",
        type: "symbol",
        minzoom: 5.5,
        layout: {
          "text-field": ["get", "name"],
          "text-font": font,
          "text-size": 12,
          "text-anchor": ["case", highSpeedStop, "left", "bottom"],
          "text-offset": ["case", highSpeedStop, ["literal", [0.75, 0]], ["literal", [0, -0.65]]],
        },
        paint: labelPaint,
      },
    ],
  };
}

export const satellite = process.env.NEXT_PUBLIC_SATELLITE_URL;
export function themeStyle(origin, theme) {
  const style = atlasStyle(origin);
  const dark = theme === "dark",
    imagery = theme === "satellite" && satellite;
  const colors = {
    background: "#172533",
    land: "#203646",
    green: "#254c47",
    built: "#334554",
    water: "#102232",
    rivers: "#436681",
    roads: "#435d70",
    rail: "#617589",
    highways: "#866e52",
    states: "#8093a6",
    national: "#ccdae7",
    buildings: "#41576b",
  };
  for (const l of style.layers) {
    if (dark && colors[l.id]) l.paint[l.type + "-color"] = colors[l.id];
    if ((dark || imagery) && l.type === "symbol")
      l.paint = {
        ...l.paint,
        "text-color": "#fff",
        "text-halo-color": "#102536",
      };
    if (
      (theme === "minimal" &&
        l.source === "context" &&
        !["water", "places"].includes(l.id)) ||
      (imagery && l.source === "context" && l.type !== "symbol")
    )
      l.layout = { ...l.layout, visibility: "none" };
    if ((dark || imagery) && routes.includes(l.id))
      l.paint["line-color"] = lineColor({
        completed: "#33d8aa",
        uc: "#ffac4a",
        proposed: "#82adff",
      }[l.id]);
  }
  if (imagery) {
    style.sources.imagery = {
      type: "raster",
      tiles: [satellite],
      tileSize: 256,
      attribution:
        process.env.NEXT_PUBLIC_SATELLITE_ATTRIBUTION || "Satellite imagery",
    };
    style.layers.splice(2, 0, {
      id: "imagery",
      source: "imagery",
      type: "raster",
    });
  }
  style.layers.splice(
    style.layers.findIndex((l) => l.id === "states"),
    0,
    {
      id: "selected-state",
      type: "fill",
      source: "india",
      "source-layer": "states",
      filter: ["==", "name", ""],
      paint: { "fill-color": "#15a38d", "fill-opacity": 0.17 },
    },
  );
  // Separate hit geometry keeps the pointer target stable as the stroke grows.
  const stroke={type:"line",source:"routes",layout:{"line-cap":"round","line-join":"round"}}
  const ink=dark||imagery?"#ffffff":"#102f42"
  style.layers.splice(style.layers.findIndex(l=>l.id==="proposed"),0,
    {...stroke,id:"route-hit",paint:{"line-width":zoom(3,2,8,3.8,16,8),"line-opacity":0}},
    {...stroke,id:"route-glow",paint:{
      "line-color":dark||imagery?"#77eeee":"#128a99",
      "line-gap-width":routeWidth,"line-width":7,"line-blur":7,
      "line-opacity":["*",0.62,["max",0,["-",boost,0.5]]]
    }},
    {...stroke,id:"focus",paint:{
      "line-color":ink,"line-gap-width":routeWidth,
      "line-width":["+",0.6,boost],"line-opacity":["min",1,boost]
    }}
  )
  return style
}
