"use client";

import { useEffect, useRef, useState } from "react";
import maplibre from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Protocol } from "pmtiles";
import { themeStyle, indiaBounds } from "./basemap.mjs";
import { resolveHighlight, transition } from "./highlight.mjs";
import { metroLines } from "../../lib/metro";
import { stages, statusKey } from "../../lib/catalog.mjs";
import styles from "./map.module.css";

const protocol = new Protocol();
maplibre.addProtocol("pmtiles", protocol.tile);

const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character],
  );

const stationValue = (value) => {
  if (value && typeof value === "object" && typeof value.value === "string") {
    return value.value
      .replace(/<[^>]*>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  return typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
    ? String(value)
    : null;
};

const stationPopup = (properties = {}) => {
  const name = properties.name || "Unnamed station";
  const details = Object.entries(properties)
    .map(([key, value]) => [key, stationValue(value)])
    .filter(([key, value]) => key !== "name" && value)
    .slice(0, 8)
    .map(
      ([key, value]) =>
        `<div class="${styles.stationDetail}"><span>${escapeHtml(key)}</span><strong>${escapeHtml(value)}</strong></div>`,
    )
    .join("");
  return `<div class="${styles.stationPopupTitle}">${escapeHtml(name)}</div>${details ? `<div class="${styles.stationDetails}">${details}</div>` : ""}`;
};

function nearbyRoutes(map, { x, y }) {
  return map.queryRenderedFeatures(
    [
      [x - 6, y - 6],
      [x + 6, y + 6],
    ],
    { layers: ["route-hit"] },
  );
}

function bindInteractions(map, props, setHovered) {
  const hover = new maplibre.Popup({
    closeButton: false,
    closeOnClick: false,
    offset: 10,
    className: styles.tooltip,
  });
  const popup = new maplibre.Popup({
    offset: 9,
    className: styles.stationPopup,
    maxWidth: "280px",
  });
  let lastLabel, lastRoute;
  function preview(id) {
    if (lastRoute === id) return;
    lastRoute = id;
    setHovered(id);
  }
  function clear() {
    preview(undefined);
    lastLabel = undefined;
    hover.remove();
    map.getCanvas().style.cursor = "";
  }
  map.on("movestart", clear);
  map.on("mousemove", (event) => {
    if (map.isMoving()) return;
    const [station] = map.queryRenderedFeatures(event.point, {
      layers: ["stations"],
    });
    const hit =
      station ||
      map.queryRenderedFeatures(event.point, { layers: ["route-hit"] })[0] ||
      nearbyRoutes(map, event.point)[0];
    preview(hit?.properties.layerId);
    if (!hit) return clear();
    map.getCanvas().style.cursor = "pointer";
    const { name, stage } = hit.properties;
    const label =
      name +
      " · " +
      (hit.properties.color && stage === "completed"
        ? "Operational"
        : stages[stage]);
    hover.setLngLat(event.lngLat);
    if (label !== lastLabel) {
      hover.setText(label);
      if (!hover.isOpen()) hover.addTo(map);
      lastLabel = label;
    }
  });
  map.on("mouseout", clear);
  function escape(e) {
    if (e.key !== "Escape" || props.current.onStation) return;
    clear();
    popup.remove();
    props.current.pick?.([]);
  }
  window.addEventListener("keydown", escape);

  map.on("click", (e) => {
    if (props.current.picking) {
      props.current.onState?.(
        map.queryRenderedFeatures(e.point, { layers: ["land"] })[0]?.properties
          .name || "",
      );
      return;
    }
    if (map.queryRenderedFeatures(e.point, { layers: ["stations"] }).length)
      return;
    const hits = nearbyRoutes(map, e.point);
    const ids = [...new Set(hits.map((f) => f.properties.layerId))];
    clear();
    popup.remove();
    props.current.pick?.(ids);
  });
  map.on("click", "stations", (event) => {
    clear();
    if (props.current.picking) return;
    const station = event.features[0];
    if (station.properties.layerId) {
      popup.remove();
      props.current.pick?.([
        ...new Set(
          event.features.map((f) => f.properties.layerId).filter(Boolean),
        ),
      ]);
      return;
    }
    if (
      props.current.onStation &&
      (station.properties.color || station.properties.highSpeed)
    ) {
      popup.remove();
      props.current.onStation(station.properties.name);
      return;
    }
    popup
      .setLngLat(station.geometry.coordinates)
      .setHTML(station.properties.details)
      .addTo(map);
  });
  return () => {
    window.removeEventListener("keydown", escape);
    clear();
    popup.remove();
  };
}

function collect(layers, stations) {
  const bounds = new maplibre.LngLatBounds();
  const routes = { type: "FeatureCollection", features: [] };
  const points = { type: "FeatureCollection", features: [] };
  function extend(c) {
    if (typeof c?.[0] === "number") bounds.extend([c[0], c[1]]);
    else c?.forEach(extend);
  }
  for (const layer of layers) {
    const stage = statusKey(layer.status);
    const color = metroLines.get(layer.component)?.color;
    for (const f of layer.geojson?.features || []) {
      extend(f.geometry?.coordinates);
      routes.features.push({
        type: "Feature",
        geometry: f.geometry,
        properties: {
          color,
          layerId: layer._id || "",
          category: layer.category || "",
          project: layer.project || "",
          component: layer.component || "",
          stage,
          name: layer.name || "Untitled route",
        },
      });
    }
    if (stations)
      for (const f of layer.stationsGeojson?.features || []) {
        extend(f.geometry?.coordinates);
        points.features.push({
          type: "Feature",
          geometry: f.geometry,
          properties: {
            stage,
            color,
            highSpeed: layer.project === "high-speed-rail/mahsr",
            interchange: Boolean(f.properties?.Interchange),
            name: f.properties?.name || "Unnamed station",
            layerId:
              f.properties?.role === "proposal-reference" ? layer._id : "",
            details: stationPopup(f.properties || {}),
          },
        });
      }
  }
  return { routes, points, bounds };
}

function fitPadding(container, margin) {
  const narrow = container.clientWidth < 720;
  return {
    top: Math.min(
      container.clientHeight / 3,
      container.clientWidth < 720 ? 100 : 64,
    ),
    left: margin,
    right: margin,
    bottom: narrow
      ? Math.min(64, container.clientHeight / 4)
      : Math.max(margin, 36),
  };
}

export default function MapComponent({
  mapdata,
  stations = true,
  fit = true,
  theme = "light",
  selected = "",
  preview,
  regionBounds,
  state = "",
  camera,
  zoom,
  ...callbacks
}) {
  const metro =
    mapdata?.some((l) => metroLines.has(l.component)) &&
    mapdata.every((l) => l.category === "metros");
  const props = useRef(callbacks);
  props.current = callbacks;
  const initial = useRef({
    theme,
    camera,
    regionBounds,
    inset: callbacks.inset,
  });
  const container = useRef(null);
  const [hovered, setHovered] = useState();
  const [map, setMap] = useState(null);
  const [error, setError] = useState("");
  const fitted = useRef(false);
  useEffect(() => {
    let view;
    try {
      view = new maplibre.Map({
        container: container.current,
        style: themeStyle(window.location.origin, initial.current.theme),
        bounds: initial.current.regionBounds || indiaBounds,
        fitBoundsOptions: { padding: fitPadding(container.current, 18) },
        renderWorldCopies: false,
        minZoom: 1.5,
        maxZoom: 19,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: false,
      });
    } catch {
      setError(
        "The map needs WebGL 2. Enable hardware acceleration in your browser and reload.",
      );
      return;
    }
    view.touchZoomRotate.disableRotation();
    view.scrollZoom.setWheelZoomRate(1 / 550);
    const desktopCard = () =>
      initial.current.inset && container.current.clientWidth > 760;
    if (desktopCard() && initial.current.regionBounds)
      view.fitBounds(initial.current.regionBounds, {
        padding: { left: 396, top: 90, right: 56, bottom: 70 },
        duration: 0,
      });
    view.addControl(
      new maplibre.NavigationControl({ showCompass: false }),
      "top-right",
    );
    view.addControl(
      new maplibre.AttributionControl({ compact: true }),
      "bottom-left",
    );
    // Leave about 11% more room than the fitted national overview.
    const overviewMargin = 0.15;
    function updateZoomLimit() {
      const element = view.getContainer();
      if (!element.clientWidth || !element.clientHeight) return;
      const overview = view.cameraForBounds(indiaBounds, {
        padding: fitPadding(element, 18),
      });
      if (!overview) return;
      const limit = Math.max(1.5, overview.zoom - overviewMargin);
      if (Math.abs(view.getMinZoom() - limit) > 1e-6) view.setMinZoom(limit);
    }
    updateZoomLimit();
    const restoreCamera = (event) => {
      const saved = event.state?.atlasCamera;
      if (
        Array.isArray(saved) &&
        saved.length === 3 &&
        saved.every(Number.isFinite)
      )
        view.jumpTo({ center: saved.slice(0, 2), zoom: saved[2] });
    };
    if (props.current.onStation)
      window.addEventListener("popstate", restoreCamera);
    const resize = new ResizeObserver(() => {
      const offset = view.getZoom() - view.getMinZoom();
      view.resize();
      updateZoomLimit();
      // Keep the national view at the same relative scale after resizing.
      if (
        offset <= overviewMargin + 1e-6 &&
        view.getZoom() > view.getMinZoom() + offset
      )
        view.setZoom(view.getMinZoom() + offset);
    });
    resize.observe(container.current);
    let cleanup;
    view.once("style.load", () => {
      cleanup = bindInteractions(view, props, setHovered);
      if (props.current.landmarks?.length) {
        view.addSource("landmarks", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: props.current.landmarks.map(([name, x, y]) => ({
              type: "Feature",
              properties: { name },
              geometry: { type: "Point", coordinates: [x, y] },
            })),
          },
        });
        view.setLayerZoomRange("places", 6, 24);
        view.addLayer({
          id: "city-labels",
          type: "symbol",
          source: "landmarks",
          maxzoom: 6,
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["Noto Sans Regular"],
            "text-size": 12,
            "text-padding": 5,
          },
          paint: {
            "text-color": initial.current.theme === "dark" ? "#fff" : "#425d6a",
            "text-halo-color":
              initial.current.theme === "dark" ? "#183142" : "#ffffff",
            "text-halo-width": 2,
          },
        });
      }
      view.on("moveend", () =>
        props.current.moved?.([...view.getCenter().toArray(), view.getZoom()]),
      );
      if (initial.current.camera) {
        const [x, y, z] = initial.current.camera;
        view.jumpTo({ center: [x, y], zoom: z });
        if (desktopCard() && props.current.stationTarget)
          view.panBy([-176, 0], { duration: 0 });
        fitted.current = true;
      }
      setMap(view);
    });
    view.on("error", (event) => {
      if (event.error.name === "AbortError") return;
      if (event.sourceId === "india")
        setError("India boundary tiles unavailable. Reload to retry.");
      else if (event.sourceId === "context")
        setError("Street detail is temporarily unavailable.");
      console.warn("Atlas map:", event.error.message);
    });
    return () => {
      window.removeEventListener("popstate", restoreCamera);
      resize.disconnect();
      cleanup?.();
      view.remove();
    };
  }, []);
  useEffect(() => {
    if (!map) return;
    map.setFilter("selected-state", ["==", "name", state]);
  }, [map, state]);
  useEffect(() => {
    if (!map) return;
    return transition(
      map,
      mapdata,
      resolveHighlight(mapdata, hovered, preview, selected),
    );
  }, [map, mapdata, hovered, preview, selected]);
  useEffect(() => {
    if (map && zoom != null && Math.abs(map.getZoom() - zoom) > 0.01)
      map.setZoom(zoom);
  }, [map, zoom]);
  useEffect(() => {
    if (!map) return;
    const features = collect(mapdata, stations);
    map.getSource("routes").setData(features.routes);
    map.getSource("stations").setData(features.points);
    if (fit && !fitted.current && !features.bounds.isEmpty()) {
      fitted.current = true;
      const padding = fitPadding(container.current, 36);
      // Keep southeastern reference points clear of the floating layer key.
      if (
        features.points.features.some(
          (f) => f.properties.layerId || f.properties.color,
        )
      ) {
        const legend = container.current.parentElement.querySelector(
          "." + styles.legend,
        );
        if (legend?.offsetHeight)
          padding.bottom = Math.min(
            container.current.clientHeight / 3,
            legend.offsetHeight + 48,
          );
      }
      if (initial.current.inset && container.current.clientWidth > 760)
        padding.left = 396;
      if (container.current.clientWidth <= 760)
        padding.bottom = Math.min(78, container.current.clientHeight / 4);
      map.fitBounds(features.bounds, {
        padding,
        maxZoom: 13,
        duration: initial.current.inset ? 480 : 0,
      });
    }
  }, [map, mapdata, stations, fit]);
  const showNetwork =
    !!callbacks.onStation && mapdata.some((l) => l.project === "metros/delhi");
  useEffect(() => {
    if (!map || !showNetwork) return;
    const button = document.createElement("button");
    button.className = styles.metroPin;
    button.textContent = "Delhi Metro";
    button.type = "button";
    button.setAttribute("aria-label", "View Delhi Metro");
    button.onclick = (e) => {
      e.stopPropagation();
      window.location.assign("/metros/delhi?theme=" + theme);
    };
    const marker = new maplibre.Marker({ element: button })
      .setLngLat([77.22, 28.64])
      .addTo(map);
    function update() {
      button.hidden = map.getZoom() >= 8;
    }
    update();
    map.on("zoom", update);
    return () => {
      map.off("zoom", update);
      marker.remove();
    };
  }, [map, theme, showNetwork]);
  return (
    <div className={styles.frame}>
      <div
        className={styles.map}
        ref={container}
        aria-label="Infrastructure map"
      />
      {error && (
        <div role="alert" className={styles.error}>
          {error}
        </div>
      )}
      <div className={styles.legend} data-metro={metro || undefined}>
        <div className={styles.legendTitle}>
          {metro ? "Metro lines" : "Layer key"}
        </div>
        <div className={styles.legendItem}>
          <span
            className={`${styles.legendSwatch} ${styles.completedSwatch}`}
          />
          <span>{metro ? "Operational" : "Completed"}</span>
        </div>
        <div className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.ucSwatch}`} />
          <span>Under construction</span>
        </div>
        <div className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.proposedSwatch}`} />
          <span>Proposed</span>
        </div>
        <div className={styles.legendItem}>
          <span className={`${styles.legendSwatch} ${styles.stationSwatch}`} />
          <span>{metro ? "Interchange" : "Stations / reference points"}</span>
        </div>
      </div>
    </div>
  );
}
