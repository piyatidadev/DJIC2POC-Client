/** Index of the last point at or before second t (secs is ascending). */
export function indexAt(secs: number[], t: number): number {
  let lo = 0;
  let hi = secs.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (secs[mid] <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** Longer than this between two points = signal lost: the graph shows a gap. */
const GAP_S = 10;

/** SVG path of height over time in a w × h box; breaks where data is missing. */
export function elevationPath(secs: number[], elevation: (number | null)[], min: number, max: number, w: number, h: number): string {
  const total = secs[secs.length - 1] || 1;
  let d = "";
  let prev: number | null = null;
  secs.forEach((s, i) => {
    const e = elevation[i];
    if (e == null) {
      prev = null;
      return;
    }
    const cmd = prev == null || s - prev > GAP_S ? "M" : "L";
    d += `${cmd}${((s / total) * w).toFixed(1)},${(h - ((e - min) / (max - min)) * h).toFixed(1)}`;
    prev = s;
  });
  return d;
}

/** 125 → "2:05", 3725 → "1:02:05". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}

export const formatKm = (m: number) => `${(m / 1000).toFixed(2)} กม.`;
