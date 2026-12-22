"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MlMap, MapLayerMouseEvent } from "maplibre-gl";
import BaseMap from "@/components/map/BaseMap";
import { C2 } from "@/theme/theme";
import { lensColor, type MediaPoint } from "./types";

interface Props {
  points: MediaPoint[];
  selected: { id: string; lat: number | null; lng: number | null } | null;
  onSelect: (id: string) => void;
  /** Called after every pan/zoom with the visible box. */
  onBounds: (bbox: [number, number, number, number]) => void;
  /** Zoom in on a point; a new seq repeats the same point. */
  flyTo: { lat: number; lng: number; seq: number } | null;
}

const SRC = "media";

function toGeoJSON(points: MediaPoint[]): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: "FeatureCollection",
    features: points.map((p) => ({
      type: "Feature",
      id: p.id,
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { id: p.id, lens: p.lens ?? "none", kind: p.kind },
    })),
  };
}

// No text layers: the default OSM raster style has no glyphs, so clusters
// show their size by radius instead of a number.
function addLayers(map: MlMap) {
  map.addSource(SRC, { type: "geojson", data: toGeoJSON([]), cluster: true, clusterRadius: 40, clusterMaxZoom: 16 });
  map.addLayer({
    id: "media-clusters",
    type: "circle",
    source: SRC,
    filter: ["has", "point_count"],
    paint: {
      "circle-color": C2.accent,
      "circle-opacity": 0.35,
      "circle-stroke-color": C2.accent,
      "circle-stroke-width": 2,
      "circle-radius": ["step", ["get", "point_count"], 12, 10, 16, 50, 22, 200, 28],
    },
  });
  map.addLayer({
    id: "media-points",
    type: "circle",
    source: SRC,
    filter: ["!", ["has", "point_count"]],
    paint: {
      "circle-color": [
        "match", ["get", "lens"],
        "wide", lensColor.wide, "zoom", lensColor.zoom, "ir", lensColor.ir,
        "visible", lensColor.visible, "sr", lensColor.sr, C2.muted,
      ],
      "circle-radius": 6,
      "circle-stroke-color": "#001528",
      "circle-stroke-width": 1.5,
    },
  });
  map.addLayer({
    id: "media-selected",
    type: "circle",
    source: SRC,
    filter: ["==", ["get", "id"], ""],
    paint: { "circle-radius": 11, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": "#fff", "circle-stroke-width": 3 },
  });
}

export default function MediaMap({ points, selected, onSelect, onBounds, flyTo }: Props) {
  const [map, setMap] = useState<MlMap | null>(null);
  const fitted = useRef(false);
  const cb = useRef({ onSelect, onBounds });
  cb.current = { onSelect, onBounds };

  const onLoad = useCallback((m: MlMap) => {
    addLayers(m);
    const bounds = () => {
      const b = m.getBounds();
      cb.current.onBounds([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
    };
    m.on("moveend", bounds);
    bounds();
    m.on("click", "media-points", (e: MapLayerMouseEvent) => {
      const id = e.features?.[0]?.properties?.id;
      if (typeof id === "string") cb.current.onSelect(id);
    });
    m.on("click", "media-clusters", async (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) return;
      const src = m.getSource(SRC) as GeoJSONSource;
      const zoom = await src.getClusterExpansionZoom(f.properties?.cluster_id as number);
      m.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as [number, number], zoom });
    });
    for (const layer of ["media-points", "media-clusters"]) {
      m.on("mouseenter", layer, () => (m.getCanvas().style.cursor = "pointer"));
      m.on("mouseleave", layer, () => (m.getCanvas().style.cursor = ""));
    }
    setMap(m);
  }, []);

  // New pins; fit the map to them the first time there are any.
  useEffect(() => {
    if (!map) return;
    (map.getSource(SRC) as GeoJSONSource | undefined)?.setData(toGeoJSON(points));
    if (!fitted.current && points.length) {
      fitted.current = true;
      let [w, s, e, n] = [180, 90, -180, -90];
      for (const p of points) {
        w = Math.min(w, p.lng); e = Math.max(e, p.lng);
        s = Math.min(s, p.lat); n = Math.max(n, p.lat);
      }
      map.fitBounds([[w, s], [e, n]], { padding: 48, maxZoom: 16, duration: 0 });
    }
  }, [map, points]);

  // Highlight the selected file and bring it into view.
  useEffect(() => {
    if (!map) return;
    map.setFilter("media-selected", ["==", ["get", "id"], selected?.id ?? ""]);
    if (selected?.lat != null && selected.lng != null) {
      const p: [number, number] = [selected.lng, selected.lat];
      if (!map.getBounds().contains(p)) map.easeTo({ center: p });
    }
  }, [map, selected?.id, selected?.lat, selected?.lng]);

  useEffect(() => {
    if (map && flyTo) map.flyTo({ center: [flyTo.lng, flyTo.lat], zoom: Math.max(map.getZoom(), 17) });
  }, [map, flyTo]);

  return <BaseMap onLoad={onLoad} />;
}
