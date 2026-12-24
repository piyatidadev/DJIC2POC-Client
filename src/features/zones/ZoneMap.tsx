"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import BaseMap from "@/components/map/BaseMap";
import { C2 } from "@/theme/theme";
import { MIN_POINTS, toPolygon, ZONE_KINDS, zoneBounds, type LngLat, type Zone, type ZoneDraft } from "./zones";

const ZONES = "zones";
const DRAFT = "zone-draft";
const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

interface Props {
  zones: Zone[];
  /** While set, clicks add corners and corners can be dragged. */
  draft: ZoneDraft | null;
  onAddPoint: (p: LngLat) => void;
  onMovePoint: (index: number, p: LngLat) => void;
  /** Zone to bring into view; a new object repeats the same zone. */
  focus: { zone: Zone } | null;
}

const at = (m: { lng: number; lat: number }): LngLat => [+m.lng.toFixed(7), +m.lat.toFixed(7)];

function addLayers(map: MlMap) {
  map.addSource(ZONES, { type: "geojson", data: EMPTY });
  map.addSource(DRAFT, { type: "geojson", data: EMPTY });
  map.addLayer({
    id: "zones-fill", type: "fill", source: ZONES,
    paint: { "fill-color": ["get", "color"], "fill-opacity": ["get", "fill"] },
  });
  map.addLayer({
    id: "zones-line", type: "line", source: ZONES,
    layout: { "line-join": "round" },
    paint: { "line-color": ["get", "color"], "line-width": 2 },
  });
  map.addLayer({
    id: "draft-fill", type: "fill", source: DRAFT, filter: ["==", ["geometry-type"], "Polygon"],
    paint: { "fill-color": C2.warn, "fill-opacity": 0.15 },
  });
  map.addLayer({
    id: "draft-line", type: "line", source: DRAFT, filter: ["==", ["geometry-type"], "LineString"],
    layout: { "line-join": "round" },
    paint: { "line-color": C2.warn, "line-width": 2 },
  });
}

// The outline is a line of its own: MapLibre drops a polygon whose area adds up
// to zero, and a crossed outline is exactly what the admin needs to see.
function draftData(points: LngLat[]): GeoJSON.FeatureCollection {
  if (points.length < 2) return EMPTY;
  const shape = toPolygon(points);
  const geometries: GeoJSON.Geometry[] = [{ type: "LineString", coordinates: shape.coordinates[0] }];
  if (points.length >= MIN_POINTS) geometries.push(shape);
  return { type: "FeatureCollection", features: geometries.map((geometry) => ({ type: "Feature", properties: {}, geometry })) };
}

/** Every zone on the map, and the one being drawn or changed. */
export default function ZoneMap({ zones, draft, onAddPoint, onMovePoint, focus }: Props) {
  const [view, setView] = useState<{ map: MlMap; newMarker: (el: HTMLElement, draggable: boolean) => Marker } | null>(null);
  const fitted = useRef(false);
  const cb = useRef({ onAddPoint, onMovePoint });
  cb.current = { onAddPoint, onMovePoint };

  const onLoad = useCallback(async (map: MlMap) => {
    const { default: maplibregl } = await import("maplibre-gl");
    addLayers(map);
    setView({ map, newMarker: (element, draggable) => new maplibregl.Marker({ element, draggable }) });
  }, []);

  const editingId = draft?.id;
  useEffect(() => {
    if (!view) return;
    const shown = zones.filter((z) => z.id !== editingId);
    (view.map.getSource(ZONES) as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: shown.map((z) => ({
        type: "Feature",
        properties: {
          color: z.active ? ZONE_KINDS[z.kind].color : C2.muted,
          fill: !z.active ? 0 : z.kind === "nofly" ? 0.2 : 0.06,
        },
        geometry: z.geom,
      })),
    });
    // HTML labels: the default OSM raster style has no glyphs for text layers.
    const labels = shown.map((z) => {
      const el = document.createElement("div");
      el.className = "c2-zone-label";
      el.textContent = z.active ? z.name : `${z.name} (ปิด)`;
      el.style.color = z.active ? ZONE_KINDS[z.kind].color : C2.muted;
      return view.newMarker(el, false).setLngLat(z.geom.coordinates[0][0]).addTo(view.map);
    });
    return () => labels.forEach((m) => m.remove());
  }, [view, zones, editingId]);

  // Fit once, when the first zones arrive.
  useEffect(() => {
    if (!view || fitted.current || zones.length === 0) return;
    fitted.current = true;
    view.map.fitBounds(zoneBounds(zones), { padding: 64, maxZoom: 16, duration: 0 });
  }, [view, zones]);

  useEffect(() => {
    if (view && focus) view.map.fitBounds(zoneBounds([focus.zone]), { padding: 64, maxZoom: 17 });
  }, [view, focus]);

  const drawing = draft !== null;
  useEffect(() => {
    if (!view || !drawing) return;
    const { map } = view;
    const click = map.on("click", (e) => cb.current.onAddPoint(at(e.lngLat.wrap())));
    map.doubleClickZoom.disable(); // two quick corners are not a zoom
    map.getCanvas().style.cursor = "crosshair";
    return () => {
      click.unsubscribe();
      map.doubleClickZoom.enable();
      map.getCanvas().style.cursor = "";
    };
  }, [view, drawing]);

  const points = draft?.points;
  useEffect(() => {
    if (!view) return;
    const src = view.map.getSource(DRAFT) as GeoJSONSource;
    src.setData(draftData(points ?? []));
    const corners = (points ?? []).map((p, i) => {
      const el = document.createElement("div");
      el.className = "c2-zone-corner";
      el.addEventListener("click", (e) => e.stopPropagation()); // not a new corner
      const marker = view.newMarker(el, true).setLngLat(p).addTo(view.map);
      marker.on("drag", () => src.setData(draftData(points!.with(i, at(marker.getLngLat())))));
      marker.on("dragend", () => cb.current.onMovePoint(i, at(marker.getLngLat().wrap())));
      return marker;
    });
    return () => corners.forEach((m) => m.remove());
  }, [view, points]);

  return (
    <BaseMap
      onLoad={(m) => void onLoad(m)}
      sx={{
        "& .c2-zone-label": {
          px: 1, borderRadius: 0.75, fontSize: 13, fontWeight: 500, whiteSpace: "nowrap",
          bgcolor: "rgba(0,21,40,0.85)", pointerEvents: "none",
        },
        "& .c2-zone-corner": {
          width: 16, height: 16, borderRadius: "50%", bgcolor: C2.warn, border: `2px solid ${C2.bg}`, cursor: "move",
        },
      }}
    />
  );
}
