"use client";

import { useCallback, useEffect, useState } from "react";
import type { GeoJSONSource, Map as MlMap } from "maplibre-gl";
import BaseMap from "@/components/map/BaseMap";
import { AIRCRAFT_SVG } from "@/features/live/LiveMap";
import { C2 } from "@/theme/theme";

const LINE = "flight-line";
const START = "flight-start";

interface Props {
  coordinates: [number, number][]; // at least 2
  /** Point the replay is at. */
  index: number;
  heading: number | null;
}

/** One flight's track, its takeoff point and the aircraft at the replay time. */
export default function FlightMap({ coordinates, index, heading }: Props) {
  const [view, setView] = useState<{ map: MlMap; move: (at: [number, number], heading: number) => void } | null>(null);

  const onLoad = useCallback(async (map: MlMap) => {
    const { default: maplibregl } = await import("maplibre-gl");
    map.addSource(LINE, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addSource(START, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({
      id: LINE,
      type: "line",
      source: LINE,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C2.accent, "line-width": 3 },
    });
    map.addLayer({
      id: START,
      type: "circle",
      source: START,
      paint: { "circle-radius": 6, "circle-color": C2.warn, "circle-stroke-color": C2.bg, "circle-stroke-width": 2 },
    });
    const el = document.createElement("div");
    el.innerHTML = AIRCRAFT_SVG;
    el.style.color = "#fff";
    el.style.lineHeight = "0";
    const marker = new maplibregl.Marker({ element: el, rotationAlignment: "map" });
    setView({ map, move: (at, deg) => marker.setLngLat(at).setRotation(deg).addTo(map) });
  }, []);

  useEffect(() => {
    if (!view) return;
    const feature = (geometry: GeoJSON.Geometry): GeoJSON.Feature => ({ type: "Feature", properties: {}, geometry });
    (view.map.getSource(LINE) as GeoJSONSource).setData(feature({ type: "LineString", coordinates }));
    (view.map.getSource(START) as GeoJSONSource).setData(feature({ type: "Point", coordinates: coordinates[0] }));
  }, [view, coordinates]);

  // Fit once per flight (the page mounts one map per flight), not on every
  // new point of a flight still in the air.
  useEffect(() => {
    if (!view) return;
    const lngs = coordinates.map((c) => c[0]);
    const lats = coordinates.map((c) => c[1]);
    const min = (v: number[]) => v.reduce((a, b) => Math.min(a, b));
    const max = (v: number[]) => v.reduce((a, b) => Math.max(a, b));
    view.map.fitBounds([[min(lngs), min(lats)], [max(lngs), max(lats)]], { padding: 48, maxZoom: 17, duration: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    view?.move(coordinates[index], heading ?? 0);
  }, [view, coordinates, index, heading]);

  return <BaseMap onLoad={(m) => void onLoad(m)} />;
}
