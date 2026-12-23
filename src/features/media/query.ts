import type { MediaFilter } from "./types";

/** Query string for GET /media, /media/points (same filter on the server). */
export function filterQuery(f: MediaFilter, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams();
  if (f.lenses.length) q.set("lens", [...f.lenses].sort().join(","));
  if (f.aircraft.length) q.set("aircraft_sn", [...f.aircraft].sort().join(","));
  if (f.kind) q.set("kind", f.kind);
  if (f.from) q.set("from", new Date(f.from).toISOString());
  if (f.to) q.set("to", new Date(f.to).toISOString());
  if (f.bbox) q.set("bbox", f.bbox.map((n) => n.toFixed(5)).join(","));
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  const s = q.toString();
  return s ? `?${s}` : "";
}

export type TimePreset = "all" | "24h" | "7d" | "30d" | "custom";

/** from/to of a preset, relative to now. */
export function presetRange(p: TimePreset, now = new Date()): { from: string | null; to: string | null } {
  const hours = { "24h": 24, "7d": 24 * 7, "30d": 24 * 30 }[p as "24h" | "7d" | "30d"];
  if (!hours) return { from: null, to: null };
  return { from: new Date(now.getTime() - hours * 3600_000).toISOString(), to: null };
}

/** datetime-local value ("2026-12-21T10:30") ↔ ISO, in the browser's zone. */
export const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

export function formatBytes(n: number | null): string {
  if (n == null) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/** "13.756300, 100.501800" with 6 decimals (~10 cm). */
export const formatLatLng = (lat: number | null, lng: number | null) =>
  lat == null || lng == null ? "—" : `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
