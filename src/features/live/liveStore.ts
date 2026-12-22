import type { Live, LiveMessage } from "./types";

/** A status older than this is shown as "no signal" even before the server says offline. */
export const STALE_MS = 10_000;
/** Track points kept per aircraft for the trail (about 15 min at 2 Hz). */
export const TRAIL_MAX = 1800;

export type Trail = [number, number][]; // [lng, lat]

/**
 * Live device state outside React. Positions change up to 5 times a second
 * per aircraft, so the map reads this store directly (marker.setLngLat,
 * source.setData) instead of going through React state; the side panel
 * re-renders from `version` at a calmer pace.
 */
export class LiveStore {
  private devices = new Map<string, Live>();
  private trails = new Map<string, { flight: string; points: Trail }>();
  private listeners = new Set<(changed: string[]) => void>();
  version = 0;

  get(sn: string): Live | undefined {
    return this.devices.get(sn);
  }

  all(): Live[] {
    return [...this.devices.values()];
  }

  trail(sn: string): Trail {
    return this.trails.get(sn)?.points ?? [];
  }

  allTrails(): { sn: string; points: Trail }[] {
    return [...this.trails.entries()].map(([sn, t]) => ({ sn, points: t.points }));
  }

  /** Calls fn with the SNs that changed; returns an unsubscribe function. */
  subscribe(fn: (changed: string[]) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  apply(m: LiveMessage) {
    switch (m.type) {
      case "snapshot": {
        const keep = new Set(m.items.map((l) => l.sn));
        const changed = [...this.devices.keys()].filter((sn) => !keep.has(sn));
        for (const sn of changed) this.devices.delete(sn);
        for (const l of m.items) this.put(l);
        this.emit([...changed, ...keep]);
        break;
      }
      case "live":
        this.put(m.data);
        this.emit([m.sn]);
        break;
      case "offline": {
        const l = this.devices.get(m.sn);
        if (l) {
          this.devices.set(m.sn, { ...l, online: false });
          this.emit([m.sn]);
        }
        break;
      }
    }
  }

  private put(l: Live) {
    this.devices.set(l.sn, l);
    if (l.kind !== "aircraft") return;
    if (!l.airborne || !l.flight_id) {
      this.trails.delete(l.sn);
      return;
    }
    if (l.lat == null || l.lng == null) return;
    let t = this.trails.get(l.sn);
    if (!t || t.flight !== l.flight_id) {
      t = { flight: l.flight_id, points: [] };
      this.trails.set(l.sn, t);
    }
    const last = t.points[t.points.length - 1];
    if (!last || last[0] !== l.lng || last[1] !== l.lat) {
      t.points.push([l.lng, l.lat]);
      if (t.points.length > TRAIL_MAX) t.points.splice(0, t.points.length - TRAIL_MAX);
    }
  }

  private emit(changed: string[]) {
    this.version++;
    for (const fn of this.listeners) fn(changed);
  }
}

/** online, stale (no message for STALE_MS) or offline. */
export function linkState(l: Live, now = Date.now()): "online" | "stale" | "offline" {
  if (!l.online) return "offline";
  return now - Date.parse(l.ts) > STALE_MS ? "stale" : "online";
}
