"use client";

import { useEffect, useRef } from "react";
import { Box, type SxProps, type Theme } from "@mui/material";
import type { Map as MlMap, StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

/**
 * Shared MapLibre map for every C2 screen (photos, live map, zones).
 *
 * Style: NEXT_PUBLIC_MAP_STYLE (URL of a style.json, e.g. served from our own
 * offline tile server) or, when unset, OpenStreetMap raster tiles, which need
 * internet. NEXT_PUBLIC_* values are fixed at build time.
 *
 * Screens add their own sources and layers in onLoad(map); onLoad runs once
 * per map, after the style has loaded. The map is removed on unmount.
 */
export interface BaseMapProps {
  center?: [number, number]; // [lng, lat]
  zoom?: number;
  onLoad?: (map: MlMap) => void;
  sx?: SxProps<Theme>;
}

const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© OpenStreetMap contributors",
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

export function mapStyle(): string | StyleSpecification {
  return process.env.NEXT_PUBLIC_MAP_STYLE || OSM_STYLE;
}

// Bangkok, until a screen fits its own data.
const DEFAULT_CENTER: [number, number] = [100.5018, 13.7563];

export default function BaseMap({ center = DEFAULT_CENTER, zoom = 10, onLoad, sx }: BaseMapProps) {
  const el = useRef<HTMLDivElement>(null);
  const onLoadRef = useRef(onLoad);
  onLoadRef.current = onLoad;
  // The first center/zoom only: later changes are the screen's job (flyTo).
  const initial = useRef({ center, zoom });

  useEffect(() => {
    let map: MlMap | undefined;
    let cancelled = false;
    // maplibre-gl touches window on import: load it in the browser only.
    import("maplibre-gl").then(({ default: maplibregl }) => {
      if (cancelled || !el.current) return;
      map = new maplibregl.Map({
        container: el.current,
        style: mapStyle(),
        center: initial.current.center,
        zoom: initial.current.zoom,
        attributionControl: { compact: true },
      });
      map.addControl(new maplibregl.NavigationControl({ visualizePitch: false }), "top-right");
      map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
      const m = map;
      m.on("load", () => onLoadRef.current?.(m));
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, []);

  return <Box ref={el} sx={{ width: "100%", height: "100%", minHeight: 240, borderRadius: 1, overflow: "hidden", ...sx }} />;
}
