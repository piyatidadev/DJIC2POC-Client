import { endText, type ControlSession } from "@/features/control/control";
import { modeLabel, type Live, type LiveMessage } from "./types";

/** A status older than this is shown as "no signal" even before the server says offline. */
export const STALE_MS = 10_000;
/** Track points kept per aircraft for the trail (about 15 min at 2 Hz). */
export const TRAIL_MAX = 1800;

/** Entries kept for the log under the control panel. */
export const LOG_MAX = 60;

export type LngLat = [number, number];
export type Trail = LngLat[];

/** ↑ from a device, ↓ sent by this console. */
export interface LogEntry {
  id: number;
  at: number;
  dir: "↑" | "↓";
  sn: string | null;
  text: string;
}

/** DJI sends 0,0 before the first GPS fix. */
export function position(l: Live | undefined): LngLat | null {
  return l?.lat == null || l.lng == null || (l.lat === 0 && l.lng === 0) ? null : [l.lng, l.lat];
}

/**
 * Live device state outside React. Positions change up to 5 times a second
 * per aircraft, so the map reads this store directly (marker.setLngLat,
 * source.setData) instead of going through React state; the side panel
 * re-renders from `version` at a calmer pace.
 */
export class LiveStore {
  private devices = new Map<string, Live>();
  private trails = new Map<string, { flight: string; points: Trail }>();
  private homes = new Map<string, LngLat>();
  private controls = new Map<string, ControlSession>();
  private controlEnds = new Map<string, string>();
  private listeners = new Set<(changed: string[]) => void>();
  private logId = 0;
  version = 0;
  /** Live messages received so far, for the osd/s reading. */
  received = 0;
  /** Newest first. */
  log: LogEntry[] = [];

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

  /** Where the aircraft took off, or stands now. */
  home(sn: string): LngLat | undefined {
    return this.homes.get(sn);
  }

  /** The open control session of an aircraft. */
  control(sn: string): ControlSession | undefined {
    return this.controls.get(sn);
  }

  allControls(): ControlSession[] {
    return [...this.controls.values()];
  }

  /** Why the last session of an aircraft ended, until a new one starts. */
  controlEnd(sn: string): string | undefined {
    return this.controlEnds.get(sn);
  }

  /** Fills in the part of the current flight from before this page was opened. */
  seedTrail(sn: string, flight: string, points: Trail) {
    const t = this.trails.get(sn);
    if (!points.length || t?.flight !== flight) return;
    // The stored track runs up to now, so of the live points only the newest is news.
    t.points = [...points, ...t.points.slice(-1)].slice(-TRAIL_MAX);
    this.homes.set(sn, points[0]);
    this.emit([sn]);
  }

  addLog(dir: LogEntry["dir"], sn: string | null, text: string) {
    this.log = [{ id: ++this.logId, at: Date.now(), dir, sn, text }, ...this.log].slice(0, LOG_MAX);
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
        for (const sn of changed) {
          this.devices.delete(sn);
          this.trails.delete(sn);
          this.homes.delete(sn);
        }
        this.addLog("↑", null, `snapshot · ${m.items.length} อุปกรณ์`);
        for (const l of m.items) this.put(l);
        for (const sn of this.controls.keys()) keep.add(sn); // redraw also those that are gone
        this.controls = new Map(m.controls?.map((c) => [c.aircraft_sn, c]));
        this.emit([...changed, ...keep, ...this.controls.keys()]);
        break;
      }
      case "live":
        this.received++;
        this.put(m.data);
        this.emit([m.sn]);
        break;
      case "control": {
        const c = m.control;
        const before = this.controls.get(m.sn);
        if (c.state === "ended") {
          this.controls.delete(m.sn);
          this.controlEnds.set(m.sn, c.end_reason ?? "");
          this.addLog("↑", m.sn, endText(c.end_reason));
        } else {
          this.controls.set(m.sn, c);
          this.controlEnds.delete(m.sn);
          if (before?.state !== c.state) this.addLog("↑", m.sn, c.state === "authorized" ? `${c.holder} ได้สิทธิ์ควบคุม` : `${c.holder} ขอสิทธิ์ควบคุม`);
        }
        this.emit([m.sn]);
        break;
      }
      case "offline": {
        const l = this.devices.get(m.sn);
        if (l) {
          if (l.online) this.addLog("↑", m.sn, "ออฟไลน์");
          this.devices.set(m.sn, { ...l, online: false });
          this.emit([m.sn]);
        }
        break;
      }
    }
  }

  private put(l: Live) {
    const before = this.devices.get(l.sn);
    this.devices.set(l.sn, l);
    if (before && before.online !== l.online) this.addLog("↑", l.sn, l.online ? "ออนไลน์" : "ออฟไลน์");
    if (l.kind !== "aircraft") return;
    if (before && before.airborne !== l.airborne) this.addLog("↑", l.sn, l.airborne ? "ขึ้นบิน" : "ลงจอดแล้ว");
    const pos = position(l);
    if (pos && !l.airborne) this.homes.set(l.sn, pos);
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

/** Modes worth naming in the list: returning and landing. */
const NAMED_MODES = new Set([9, 10, 11, 12]);

export function stateText(l: Live | undefined, now = Date.now()): string {
  const s = l ? linkState(l, now) : "offline";
  if (!l || s === "offline") return "ออฟไลน์";
  if (s === "stale") return "สัญญาณขาด";
  if (!l.airborne) return "จอดอยู่";
  return l.mode_code != null && NAMED_MODES.has(l.mode_code) ? modeLabel[l.mode_code] : "กำลังบิน";
}

/** Compass heading 0–359; DJI reports -180..180. */
export const compass = (deg: number) => ((Math.round(deg) % 360) + 360) % 360;
