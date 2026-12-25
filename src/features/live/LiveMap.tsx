"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import BaseMap from "@/components/map/BaseMap";
import { activeTask } from "@/features/control/control";
import type { MediaPoint } from "@/features/media/types";
import { ZONE_KINDS, type Zone } from "@/features/zones/zones";
import { C2 } from "@/theme/theme";
import { linkState, position, type LiveStore } from "./liveStore";
import type { Live } from "./types";

const TRAIL_SOURCE = "c2-live-trails";
const ZONE_SOURCE = "c2-live-zones";
const PHOTO_SOURCE = "c2-live-photos";
const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };

export interface LiveMapHandle {
  flyTo(sn: string): void;
}

interface Props {
  store: LiveStore;
  /** Display name per SN, from the fleet list. */
  names: Map<string, string>;
  selected: string | null;
  onSelect: (sn: string) => void;
  /** Zones in force. */
  zones: Zone[];
  photos: MediaPoint[];
  /** Position under the mouse. */
  onPointer: (lat: number, lng: number) => void;
  /** Click on the map itself, not on an aircraft. */
  onPick: (lat: number, lng: number) => void;
  /** The point being confirmed. */
  picked: { lat: number; lng: number } | null;
  handle: RefObject<LiveMapHandle | null>;
}

interface AircraftMarker {
  marker: Marker;
  icon: HTMLElement;
  text: HTMLElement;
  root: HTMLElement;
  home?: Marker;
  target?: Marker;
}

function targetElement() {
  const el = document.createElement("div");
  el.className = "c2-target";
  return el;
}

export const AIRCRAFT_SVG = `<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 2 L19 20 L12 16 L5 20 Z" fill="currentColor" stroke="#001528" stroke-width="1.5" stroke-linejoin="round"/></svg>`;

function color(l: Live, selected: boolean): string {
  switch (linkState(l)) {
    case "offline":
      return "#64748B";
    case "stale":
      return C2.warn;
    default:
      return selected ? C2.accent : "#fff";
  }
}

/** Yellow square with a dark edge. */
function photoIcon() {
  const size = 10;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const [x, y] = [i % size, Math.floor(i / size)];
    const edge = x === 0 || y === 0 || x === size - 1 || y === size - 1;
    data.set(edge ? [0, 21, 40, 255] : [251, 191, 36, 255], i * 4);
  }
  return { width: size, height: size, data };
}

/** The selected aircraft's trail stands out. */
function trailPaint(selected: string | null) {
  const pick = <T,>(yes: T, no: T) => ["case", ["==", ["get", "sn"], selected ?? ""], yes, no] as ExpressionSpecification;
  return { "line-color": pick<string>(C2.accent, "#fff"), "line-opacity": pick(0.8, 0.35) };
}

/**
 * The live map: one HTML marker per aircraft (created once, then moved with
 * setLngLat), its takeoff point and a GeoJSON line while it flies. Updates
 * come straight from the LiveStore and are applied once per animation frame,
 * never through React state.
 */
export default function LiveMap({ store, names, selected, onSelect, zones, photos, onPointer, onPick, picked, handle }: Props) {
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState<{ map: MlMap; newMarker: (el: HTMLElement, anchor?: "center") => Marker } | null>(null);
  const markers = useRef(new Map<string, AircraftMarker>());
  const namesRef = useRef(names);
  const selectRef = useRef(onSelect);
  const pointerRef = useRef(onPointer);
  const pickRef = useRef(onPick);
  const selectedRef = useRef(selected);
  namesRef.current = names;
  selectRef.current = onSelect;
  pointerRef.current = onPointer;
  pickRef.current = onPick;
  const fitted = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);

  handle.current = {
    flyTo(sn) {
      const pos = position(store.get(sn));
      if (mapRef.current && pos) {
        mapRef.current.flyTo({ center: pos, zoom: Math.max(mapRef.current.getZoom(), 16) });
      }
    },
  };

  // Highlight the selected aircraft and its trail.
  useEffect(() => {
    selectedRef.current = selected;
    for (const [sn, m] of markers.current) {
      m.root.classList.toggle("selected", sn === selected);
      const l = store.get(sn);
      if (l) m.icon.style.color = color(l, sn === selected);
    }
    if (!ready) return;
    const paint = trailPaint(selected);
    ready.map.setPaintProperty(TRAIL_SOURCE, "line-color", paint["line-color"]);
    ready.map.setPaintProperty(TRAIL_SOURCE, "line-opacity", paint["line-opacity"]);
  }, [selected, store, ready]);

  // Names arrive later than the first positions.
  useEffect(() => {
    for (const [sn, m] of markers.current) m.text.textContent = names.get(sn) ?? sn;
  }, [names]);

  useEffect(() => {
    if (!ready) return;
    (ready.map.getSource(ZONE_SOURCE) as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: zones.map((z) => ({ type: "Feature", properties: { kind: z.kind }, geometry: z.geom })),
    });
    // HTML labels: the default raster style has no glyphs for text layers.
    const labels = zones.map((z) => {
      const el = document.createElement("div");
      el.className = "c2-zone-label";
      el.style.color = ZONE_KINDS[z.kind].color;
      el.textContent = z.name;
      return ready.newMarker(el).setLngLat(z.geom.coordinates[0][0]).addTo(ready.map);
    });
    return () => labels.forEach((m) => m.remove());
  }, [ready, zones]);

  useEffect(() => {
    if (!ready) return;
    (ready.map.getSource(PHOTO_SOURCE) as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: photos.map((p) => ({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [p.lng, p.lat] } })),
    });
  }, [ready, photos]);

  const [pickedLat, pickedLng] = [picked?.lat, picked?.lng];
  useEffect(() => {
    if (!ready || pickedLat == null || pickedLng == null) return;
    const m = ready.newMarker(targetElement(), "center").setLngLat([pickedLng, pickedLat]).addTo(ready.map);
    return () => void m.remove();
  }, [ready, pickedLat, pickedLng]);

  const onLoad = async (map: MlMap) => {
    const { default: maplibregl } = await import("maplibre-gl");
    mapRef.current = map;
    map.dragRotate.disable();
    map.touchZoomRotate.disableRotation();
    map.on("mousemove", (e) => pointerRef.current(e.lngLat.lat, e.lngLat.lng));
    map.on("click", (e) => pickRef.current(e.lngLat.lat, e.lngLat.wrap().lng));

    map.addSource(ZONE_SOURCE, { type: "geojson", data: EMPTY });
    map.addLayer({
      id: "c2-live-nofly",
      type: "fill",
      source: ZONE_SOURCE,
      filter: ["==", ["get", "kind"], "nofly"],
      paint: { "fill-color": ZONE_KINDS.nofly.color, "fill-opacity": 0.14 },
    });
    map.addLayer({
      id: "c2-live-zone-lines",
      type: "line",
      source: ZONE_SOURCE,
      paint: {
        "line-color": ["match", ["get", "kind"], "nofly", ZONE_KINDS.nofly.color, ZONE_KINDS.allow.color],
        "line-width": 2,
        "line-dasharray": [4, 3],
      },
    });
    map.addSource(TRAIL_SOURCE, { type: "geojson", data: EMPTY });
    map.addLayer({
      id: TRAIL_SOURCE,
      type: "line",
      source: TRAIL_SOURCE,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-width": 2, ...trailPaint(selectedRef.current) },
    });
    map.addImage(PHOTO_SOURCE, photoIcon());
    map.addSource(PHOTO_SOURCE, { type: "geojson", data: EMPTY });
    map.addLayer({
      id: PHOTO_SOURCE,
      type: "symbol",
      source: PHOTO_SOURCE,
      layout: { "icon-image": PHOTO_SOURCE, "icon-allow-overlap": true },
    });

    const upsert = (l: Live) => {
      const pos = position(l);
      if (!pos) return;
      let m = markers.current.get(l.sn);
      if (!m) {
        const root = document.createElement("div");
        root.className = "c2-mk";
        const icon = document.createElement("div");
        icon.className = "c2-mk-icon";
        icon.innerHTML = AIRCRAFT_SVG;
        const text = document.createElement("div");
        text.className = "c2-mk-label";
        root.append(icon, text);
        root.addEventListener("click", (e) => {
          e.stopPropagation();
          selectRef.current(l.sn);
        });
        const marker = new maplibregl.Marker({ element: root, anchor: "top" }).setLngLat(pos).addTo(map);
        m = { marker, icon, text, root };
        markers.current.set(l.sn, m);
        root.classList.toggle("selected", l.sn === selectedRef.current);
      } else {
        m.marker.setLngLat(pos);
      }
      m.icon.style.color = color(l, l.sn === selectedRef.current);
      m.icon.style.transform = `rotate(${l.heading ?? 0}deg)`;
      m.text.textContent = namesRef.current.get(l.sn) ?? l.sn;
      m.root.style.zIndex = "2";
      const task = activeTask(store.control(l.sn));
      if (task && (task.lat || task.lng)) { // 0,0: the server restarted and lost the point
        m.target ??= new maplibregl.Marker({ element: targetElement() }).setLngLat([task.lng, task.lat]).addTo(map);
        m.target.setLngLat([task.lng, task.lat]);
      } else {
        m.target?.remove();
        m.target = undefined;
      }
      const home = store.home(l.sn);
      if (!home) return;
      if (!m.home) {
        const el = document.createElement("div");
        el.className = "c2-home";
        el.textContent = "H";
        m.home = new maplibregl.Marker({ element: el }).setLngLat(home).addTo(map);
      }
      m.home.setLngLat(home);
    };

    const drawTrails = () => {
      const src = map.getSource(TRAIL_SOURCE) as GeoJSONSource | undefined;
      src?.setData({
        type: "FeatureCollection",
        features: store
          .allTrails()
          .filter((t) => t.points.length > 1)
          .map((t) => ({ type: "Feature", properties: { sn: t.sn }, geometry: { type: "LineString", coordinates: t.points } })),
      });
    };

    const fit = () => {
      if (fitted.current) return;
      const pts = store.all().filter((l) => l.kind === "aircraft").map(position).filter((p) => p !== null);
      if (pts.length === 0) return;
      fitted.current = true;
      const b = new maplibregl.LngLatBounds();
      for (const p of pts) b.extend(p);
      map.fitBounds(b, { padding: 80, maxZoom: 16, duration: 0 });
      const c = map.getCenter();
      pointerRef.current(c.lat, c.lng);
    };

    // Batch store changes into one map update per frame.
    const dirty = new Set<string>();
    let frame = 0;
    const flush = () => {
      frame = 0;
      let trails = false;
      for (const sn of dirty) {
        const l = store.get(sn);
        if (l?.kind === "rc") continue; // the map shows aircraft only
        trails = true;
        if (l) {
          upsert(l);
        } else {
          markers.current.get(sn)?.marker.remove();
          markers.current.get(sn)?.home?.remove();
          markers.current.get(sn)?.target?.remove();
          markers.current.delete(sn);
        }
      }
      dirty.clear();
      if (trails) drawTrails();
      fit();
    };
    const unsubscribe = store.subscribe((changed) => {
      for (const sn of changed) dirty.add(sn);
      if (!frame) frame = requestAnimationFrame(flush);
    });
    // Re-colour devices that went quiet (stale) without a new message.
    const restyle = setInterval(() => {
      for (const l of store.all()) dirty.add(l.sn);
      if (!frame) frame = requestAnimationFrame(flush);
    }, 2000);
    for (const l of store.all()) dirty.add(l.sn);
    flush();
    setReady({ map, newMarker: (element, anchor) => new maplibregl.Marker({ element, anchor: anchor ?? "top-left" }) });

    cleanup.current = () => {
      unsubscribe();
      clearInterval(restyle);
      if (frame) cancelAnimationFrame(frame);
      for (const m of markers.current.values()) {
        m.marker.remove();
        m.home?.remove();
        m.target?.remove();
      }
      markers.current.clear();
      mapRef.current = null;
    };
  };

  useEffect(() => () => cleanup.current?.(), []);

  return (
    <BaseMap
      onLoad={(m) => void onLoad(m)}
      sx={{
        "& .c2-mk": { display: "flex", flexDirection: "column", alignItems: "center", cursor: "pointer", marginTop: "-14px" },
        "& .c2-mk-icon": { lineHeight: 0, transition: "transform 0.2s linear", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.6))" },
        "& .c2-mk-label": {
          mt: 0.5, fontSize: 13, fontWeight: 500, lineHeight: 1.4, whiteSpace: "nowrap", color: "#fff",
          textShadow: "0 0 3px #001528, 0 0 3px #001528, 0 0 3px #001528",
        },
        "& .c2-mk.selected .c2-mk-icon": { borderRadius: "50%", bgcolor: "rgba(0,180,216,.18)", boxShadow: "0 0 0 6px rgba(0,180,216,.18)", outline: `1px solid ${C2.accent}`, outlineOffset: "6px" },
        "& .c2-mk.selected .c2-mk-label": { mt: 1.25 },
        "& .c2-home": {
          width: 18, height: 18, boxSizing: "border-box", borderRadius: "50%", border: `2px solid ${C2.warn}`, color: C2.warn,
          fontSize: 10, fontWeight: 600, display: "grid", placeItems: "center", pointerEvents: "none",
        },
        "& .c2-target": {
          width: 22, height: 22, boxSizing: "border-box", borderRadius: "50%", border: `3px solid ${C2.accent}`, bgcolor: "rgba(0,21,40,.5)",
          boxShadow: "0 0 0 2px #001528", pointerEvents: "none",
        },
        "& .c2-zone-label": {
          p: 0.75, fontSize: 12, whiteSpace: "nowrap", pointerEvents: "none", textShadow: "0 0 3px #001528, 0 0 3px #001528",
        },
      }}
    />
  );
}
