import { C2 } from "@/theme/theme";

export type ZoneKind = "allow" | "nofly";
export type LngLat = [number, number];

/** GeoJSON Polygon with one closed ring. */
export interface ZonePolygon {
  type: "Polygon";
  coordinates: LngLat[][];
}

/** GET /api/v1/zones item (geo.Zone). */
export interface Zone {
  id: string;
  name: string;
  kind: ZoneKind;
  geom: ZonePolygon;
  active: boolean;
}

/** A zone being drawn or changed. `points` are the corners, without the closing one. */
export interface ZoneDraft {
  id: string | null; // null = new
  name: string;
  kind: ZoneKind;
  points: LngLat[];
}

export const ZONE_KINDS: Record<ZoneKind, { label: string; color: string }> = {
  allow: { label: "เขตที่อนุญาต", color: C2.accent },
  nofly: { label: "เขตห้ามบิน", color: C2.danger },
};

export const MIN_POINTS = 3;
export const MAX_POINTS = 500; // same as the server

export const toPolygon = (points: LngLat[]): ZonePolygon => ({ type: "Polygon", coordinates: [[...points, points[0]]] });

export const toDraft = ({ id, name, kind, geom }: Zone): ZoneDraft => ({ id, name, kind, points: geom.coordinates[0].slice(0, -1) });

/** [[west, south], [east, north]] around every zone given (at least one). */
export function zoneBounds(zones: Zone[]): [LngLat, LngLat] {
  let [w, s, e, n] = [180, 90, -180, -90];
  for (const [lng, lat] of zones.flatMap((z) => z.geom.coordinates[0])) {
    w = Math.min(w, lng); e = Math.max(e, lng);
    s = Math.min(s, lat); n = Math.max(n, lat);
  }
  return [[w, s], [e, n]];
}
