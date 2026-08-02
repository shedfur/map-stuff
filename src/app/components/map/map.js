"use client"

import { useCallback, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import indiaBoundaryLines from '../../../../public/dispute.json';
import styles from './map.module.css';

const STATUS_THEME = {
  completed: {
    color: '#08735a',
    fillColor: '#20a57a',
    dashArray: null,
    label: 'Completed',
  },
  'u/c': {
    color: '#c86d12',
    fillColor: '#f6a623',
    dashArray: '8 6',
    label: 'Under construction',
  },
  proposed: {
    color: '#3167d8',
    fillColor: '#69a4ff',
    dashArray: '3 6',
    label: 'Proposed',
  },
  default: {
    color: '#526477',
    fillColor: '#8294a6',
    dashArray: null,
    label: 'Other',
  },
};

const getStatusToken = (project) => {
  const raw = String(project?.status || '').toLowerCase().trim();
  if (raw === 'completed') return 'completed';
  if (raw === 'u/c' || raw === 'uc' || raw.includes('under')) return 'u/c';
  if (raw === 'proposed') return 'proposed';
  return 'default';
};

const getLayerLabel = (project) => project?.name || project?.geojson?.properties?.name || 'Untitled project';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const getRoadWeight = (zoom) => clamp(1.1 + (zoom - 4) * 0.68, 1.7, 8);

const getHoverWeight = (zoom) => clamp(getRoadWeight(zoom) + 1.8, 2.6, 10);

const getBoundaryWeight = (zoom) => clamp(0.55 + (zoom - 4) * 0.22, 0.8, 2.8);

const STATION_MARKER_ZOOM = 6;
const STATION_LABEL_ZOOM = 9;

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;',
}[character]));

const stationValue = (value) => {
  if (value && typeof value === 'object' && typeof value.value === 'string') {
    return value.value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : null;
};

const stationPopup = (properties = {}) => {
  const name = properties.name || 'Unnamed station';
  const details = Object.entries(properties)
    .map(([key, value]) => [key, stationValue(value)])
    .filter(([key, value]) => key !== 'name' && value)
    .slice(0, 8)
    .map(([key, value]) => `<div class="${styles.stationDetail}"><span>${escapeHtml(key)}</span><strong>${escapeHtml(value)}</strong></div>`)
    .join('');
  return `<div class="${styles.stationPopupTitle}">${escapeHtml(name)}</div>${details ? `<div class="${styles.stationDetails}">${details}</div>` : ''}`;
};

const BoundaryLayer = ({ data }) => {
  const map = useMap();

  useEffect(() => {
    const boundaryStyle = (feature) => {
      const weight = getBoundaryWeight(map.getZoom());

      return {
        color:
          feature.properties.boundary === 'disputed'
            ? '#f5efe8'
            : '#b7a5b4',
        opacity: feature.properties.boundary === 'disputed' ? 0.9 : 0.6,
        fillOpacity: 0,
        weight:
          feature.properties.boundary === 'disputed'
            ? weight * 2
            : weight,
        lineCap: 'round',
        lineJoin: 'round',
      };
    };

    const geoJsonLayer = L.geoJSON(data, {
      style: boundaryStyle,
      renderer: L.canvas(),
    }).addTo(map);

    const handleZoom = () => {
      geoJsonLayer.eachLayer((layer) => {
        layer.setStyle(boundaryStyle(layer.feature));
      });
    };

    map.on('zoomend', handleZoom);

    return () => {
      map.off('zoomend', handleZoom);
      map.removeLayer(geoJsonLayer);
    };
  }, [map, data]);

  return null;
};

const RoadLayer = ({ mapdata }) => {
  const map = useMap();
  const projectLayers = useRef(new Map());

  const getStyle = useCallback((project) => {
    const status = getStatusToken(project);
    const theme = STATUS_THEME[status] || STATUS_THEME.default;

    return {
      color: theme.color,
      opacity: 0.96,
      weight: getRoadWeight(map.getZoom()),
      dashArray: theme.dashArray,
      lineCap: 'round',
      lineJoin: 'round',
    };
  }, [map]);

  const createProjectLayer = useCallback((project) => {
    const status = getStatusToken(project);
    const theme = STATUS_THEME[status] || STATUS_THEME.default;
    const title = getLayerLabel(project);

    const layer = L.geoJSON(project.geojson, {
      renderer: L.canvas(),
      style: () => getStyle(project),
      onEachFeature: (_feature, leafletLayer) => {
        leafletLayer.bindTooltip(
          `<div class="${styles.tooltipTitle}">${title}</div><div class="${styles.tooltipMeta}">${theme.label}</div>`,
          { sticky: true, direction: 'auto', opacity: 0.96, className: styles.tooltip }
        );
        leafletLayer.on({
          mouseover: () => {
            leafletLayer.setStyle({ weight: getHoverWeight(map.getZoom()), opacity: 1 });
            leafletLayer.bringToFront?.();
          },
          mouseout: () => leafletLayer.setStyle(getStyle(project)),
        });
      },
    });

    return layer;
  }, [getStyle, map]);

  useEffect(() => {
    const nextIds = new Set();
    (mapdata || []).forEach((project) => {
      if (!project?.geojson) return;
      const id = String(project._id || project.id || project.name);
      nextIds.add(id);
      if (!projectLayers.current.has(id)) {
        const layer = createProjectLayer(project);
        layer.addTo(map);
        projectLayers.current.set(id, { layer, project });
      }
    });

    projectLayers.current.forEach(({ layer }, id) => {
      if (!nextIds.has(id)) {
        map.removeLayer(layer);
        projectLayers.current.delete(id);
      }
    });
  }, [map, mapdata, createProjectLayer]);

  useEffect(() => {
    const refreshWeights = () => {
      projectLayers.current.forEach(({ layer, project }) => layer.setStyle(getStyle(project)));
    };
    map.on('zoomend', refreshWeights);
    return () => map.off('zoomend', refreshWeights);
  }, [map, getStyle]);

  useEffect(() => () => {
    projectLayers.current.forEach(({ layer }) => map.removeLayer(layer));
    projectLayers.current.clear();
  }, [map]);

  return null;
};

const StationLayer = ({ mapdata }) => {
  const map = useMap();
  const projectLayers = useRef(new Map());

  const updateVisibility = useCallback(() => {
    const showMarkers = map.getZoom() >= STATION_MARKER_ZOOM;
    const showLabels = map.getZoom() >= STATION_LABEL_ZOOM;
    projectLayers.current.forEach(({ layer }) => {
      if (showMarkers) {
        if (!map.hasLayer(layer)) layer.addTo(map);
      } else if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
      layer.eachLayer((station) => {
        if (!station.getTooltip()) return;
        station.getTooltip().options.permanent = showLabels;
        if (showLabels) station.openTooltip();
        else station.closeTooltip();
      });
    });
  }, [map]);

  const createProjectLayer = useCallback((project) => L.geoJSON(project.stationsGeojson, {
    renderer: L.canvas(),
    pointToLayer: (feature, latlng) => L.circleMarker(latlng, {
      renderer: L.canvas(),
      radius: 5,
      color: '#ffffff',
      weight: 2,
      fillColor: STATUS_THEME[getStatusToken(project)]?.fillColor || STATUS_THEME.default.fillColor,
      fillOpacity: 1,
    }),
    onEachFeature: (feature, station) => {
      const properties = feature.properties || {};
      const name = escapeHtml(properties.name || 'Unnamed station');
      station.bindTooltip(name, { className: styles.stationLabel, direction: 'top', offset: [0, -6], opacity: 0.95 });
      station.bindPopup(stationPopup(properties), { className: styles.stationPopup, maxWidth: 260 });
      station.on({
        mouseover: () => station.setStyle({ radius: 7, weight: 3 }),
        mouseout: () => station.setStyle({ radius: 5, weight: 2 }),
      });
    },
  }), []);

  useEffect(() => {
    const nextIds = new Set();
    (mapdata || []).forEach((project) => {
      if (!project?.stationsGeojson?.features?.length) return;
      const id = String(project._id || project.id || project.name);
      nextIds.add(id);
      if (!projectLayers.current.has(id)) {
        const layer = createProjectLayer(project);
        projectLayers.current.set(id, { layer, project });
      }
    });
    projectLayers.current.forEach(({ layer }, id) => {
      if (!nextIds.has(id)) {
        map.removeLayer(layer);
        projectLayers.current.delete(id);
      }
    });
    updateVisibility();
  }, [map, mapdata, createProjectLayer, updateVisibility]);

  useEffect(() => {
    map.on('zoomend', updateVisibility);
    return () => map.off('zoomend', updateVisibility);
  }, [map, updateVisibility]);

  useEffect(() => () => {
    projectLayers.current.forEach(({ layer }) => map.removeLayer(layer));
    projectLayers.current.clear();
  }, [map]);

  return null;
};

const MapComponent = ({ mapdata }) => {
  const bounds = [
    [-90, -180],
    [90, 180],
  ];

  return (
    <>
      <MapContainer
        className={styles.map}
        center={[20, 78]}
        zoom={4.5}
        minZoom={4}
        preferCanvas={true}
        maxBounds={bounds}
        maxBoundsViscosity={1.0}
      >
        <TileLayer
          noWrap={true}
          continuousWorld={false}
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="OpenStreetMap contributors"
        />

        <BoundaryLayer data={indiaBoundaryLines} />
        <RoadLayer mapdata={mapdata} />
        <StationLayer mapdata={mapdata} />

        <div className={styles.legend}>
          <div className={styles.legendTitle}>Layer key</div>
          <div className={styles.legendItem}>
            <span className={`${styles.legendSwatch} ${styles.completedSwatch}`} />
            <span>Completed</span>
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
            <span>Stations</span>
          </div>
        </div>
      </MapContainer>
    </>
  );
};

export default MapComponent;
