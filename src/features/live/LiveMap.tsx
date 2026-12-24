"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import BaseMap from "@/components/map/BaseMap";
import { C2 } from "@/theme/theme";
import { linkState, type LiveStore } from "./liveStore";
import type { Live } from "./types";

const TRAIL_SOURCE = "c2-live-trails";

export interface LiveMapHandle {
  flyTo(sn: string): void;
}

interface Props {
  store: LiveStore;
  /** Display name per SN (callsign/model), from the fleet list. */
  names: Map<string, string>;
  selected: string | null;
  onSelect: (sn: string) => void;
  handle: RefObject<LiveMapHandle | null>;
}

export const AIRCRAFT_SVG = `<svg viewBox="0 0 24 24" width="28" height="28"><path d="M12 2 L19 20 L12 16 L5 20 Z" fill="currentColor" stroke="#001528" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
const RC_SVG = `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="7" fill="currentColor" stroke="#001528" stroke-width="2"/></svg>`;

function color(l: Live): string {
  switch (linkState(l)) {
    case "offline":
      return "#64748B";
    case "stale":
      return C2.warn;
    default:
      return l.kind === "rc" ? C2.muted : l.airborne ? C2.accent : C2.ok;
  }
}

function label(l: Live, name: string): string {
  if (l.kind === "rc") return name;
  const h = l.elevation != null && l.airborne ? ` · ${Math.round(l.elevation)} ม.` : "";
  return name + h;
}

/**
 * The live map: one HTML marker per device (created once, then moved with
 * setLngLat) and a GeoJSON line per flying aircraft. Updates come straight
 * from the LiveStore and are applied once per animation frame, never
 * through React state.
 */
export default function LiveMap({ store, names, selected, onSelect, handle }: Props) {
  const mapRef = useRef<MlMap | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; icon: HTMLElement; text: HTMLElement; root: HTMLElement }>());
  const namesRef = useRef(names);
  const selectRef = useRef(onSelect);
  const selectedRef = useRef(selected);
  namesRef.current = names;
  selectRef.current = onSelect;
  const fitted = useRef(false);
  const cleanup = useRef<(() => void) | null>(null);

  handle.current = {
    flyTo(sn) {
      const l = store.get(sn);
      if (mapRef.current && l?.lat != null && l.lng != null) {
        mapRef.current.flyTo({ center: [l.lng, l.lat], zoom: Math.max(mapRef.current.getZoom(), 16) });
      }
    },
  };

  // Highlight the selected marker.
  useEffect(() => {
    selectedRef.current = selected;
    for (const [sn, m] of markers.current) m.root.classList.toggle("selected", sn === selected);
  }, [selected]);

  // Names arrive later than the first positions.
  useEffect(() => {
    for (const [sn, m] of markers.current) {
      const l = store.get(sn);
      if (l) m.text.textContent = label(l, names.get(sn) ?? sn);
    }
  }, [names, store]);

  const onLoad = async (map: MlMap) => {
    const { default: maplibregl } = await import("maplibre-gl");
    mapRef.current = map;
    map.dragRotate.disable();
    map.touchZoomRotate.disableRotation();
    map.addSource(TRAIL_SOURCE, { type: "geojson", data: { type: "FeatureCollection", features: [] } });
    map.addLayer({
      id: TRAIL_SOURCE,
      type: "line",
      source: TRAIL_SOURCE,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": C2.accent, "line-width": 3, "line-opacity": 0.85 },
    });

    const upsert = (l: Live) => {
      if (l.lat == null || l.lng == null || (l.lat === 0 && l.lng === 0)) return;
      let m = markers.current.get(l.sn);
      if (!m) {
        const root = document.createElement("div");
        root.className = `c2-mk ${l.kind}`;
        const icon = document.createElement("div");
        icon.className = "c2-mk-icon";
        icon.innerHTML = l.kind === "rc" ? RC_SVG : AIRCRAFT_SVG;
        const text = document.createElement("div");
        text.className = "c2-mk-label";
        root.append(icon, text);
        root.addEventListener("click", (e) => {
          e.stopPropagation();
          selectRef.current(l.sn);
        });
        const marker = new maplibregl.Marker({ element: root, anchor: "top" }).setLngLat([l.lng, l.lat]).addTo(map);
        m = { marker, icon, text, root };
        markers.current.set(l.sn, m);
        root.classList.toggle("selected", l.sn === selectedRef.current);
      } else {
        m.marker.setLngLat([l.lng, l.lat]);
      }
      m.icon.style.color = color(l);
      if (l.kind === "aircraft") m.icon.style.transform = `rotate(${l.heading ?? 0}deg)`;
      m.text.textContent = label(l, namesRef.current.get(l.sn) ?? l.sn);
      m.root.style.zIndex = l.kind === "aircraft" ? "2" : "1";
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
      const pts = store.all().filter((l) => l.lat != null && l.lng != null && !(l.lat === 0 && l.lng === 0));
      if (pts.length === 0) return;
      fitted.current = true;
      const b = new maplibregl.LngLatBounds();
      for (const l of pts) b.extend([l.lng!, l.lat!]);
      map.fitBounds(b, { padding: 80, maxZoom: 16, duration: 0 });
    };

    // Batch store changes into one map update per frame.
    const dirty = new Set<string>();
    let frame = 0;
    const flush = () => {
      frame = 0;
      let trails = false;
      for (const sn of dirty) {
        const l = store.get(sn);
        if (l) {
          upsert(l);
          trails ||= l.kind === "aircraft";
        } else {
          markers.current.get(sn)?.marker.remove();
          markers.current.delete(sn);
          trails = true;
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

    cleanup.current = () => {
      unsubscribe();
      clearInterval(restyle);
      if (frame) cancelAnimationFrame(frame);
      for (const m of markers.current.values()) m.marker.remove();
      markers.current.clear();
      mapRef.current = null;
    };
  };

  useEffect(() => () => cleanup.current?.(), []);

  return (
    <BaseMap
      onLoad={(m) => void onLoad(m)}
      sx={{
        "& .c2-mk": { display: "flex", flexDirection: "column", alignItems: "center", cursor: "pointer" },
        "& .c2-mk.aircraft": { marginTop: "-14px" },
        "& .c2-mk.rc": { marginTop: "-9px" },
        "& .c2-mk-icon": { lineHeight: 0, transition: "transform 0.2s linear", filter: "drop-shadow(0 1px 2px rgba(0,0,0,.6))" },
        "& .c2-mk-label": {
          mt: 0.25,
          px: 1,
          borderRadius: 0.75,
          fontSize: 13,
          fontWeight: 500,
          whiteSpace: "nowrap",
          bgcolor: "rgba(0,21,40,0.85)",
          color: "#E2E8F0",
          border: "1px solid rgba(148,163,184,0.3)",
        },
        "& .c2-mk.selected .c2-mk-label": { borderColor: C2.accent, color: C2.accent },
      }}
    />
  );
}
