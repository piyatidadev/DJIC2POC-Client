"use client";

import { useMemo, type PointerEvent } from "react";
import { Box, Typography } from "@mui/material";
import { C2 } from "@/theme/theme";
import { elevationPath } from "./track";

const W = 1000;
const H = 100;

interface Props {
  secs: number[]; // seconds since the first point
  elevation: (number | null)[];
  t: number;
  onSeek: (t: number) => void;
}

/**
 * Height above takeoff over time, with a cursor at the replay time. Click or
 * drag to seek; keyboard users have the slider below, on the same time scale.
 */
export default function AltitudeChart({ secs, elevation, t, onSeek }: Props) {
  const total = secs[secs.length - 1] || 1;
  const { min, max, peak, path } = useMemo(() => {
    let lo = 0; // below the takeoff point is possible
    let hi = 1;
    let top: number | null = null;
    for (const e of elevation) {
      if (e == null) continue;
      lo = Math.min(lo, e);
      hi = Math.max(hi, e);
      top = Math.max(top ?? e, e);
    }
    return { min: lo, max: hi, peak: top, path: elevationPath(secs, elevation, lo, hi, W, H) };
  }, [secs, elevation]);
  const summary = peak == null ? "ไม่มีข้อมูลความสูง" : `สูงสุด ${peak.toFixed(0)} ม.`;
  const x = (t / total) * W;
  const zero = H + (min / (max - min)) * H;

  const seek = (e: PointerEvent<SVGSVGElement>) => {
    if (e.buttons !== 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.getBoundingClientRect();
    onSeek(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)) * total);
  };

  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        ความสูงเหนือจุดขึ้นบิน · {summary}
      </Typography>
      <Box
        component="svg"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`กราฟความสูงตลอดเที่ยวบิน ${summary}`}
        onPointerDown={seek}
        onPointerMove={seek}
        sx={{
          display: "block",
          width: "100%",
          height: 96,
          my: 0.5,
          overflow: "visible",
          cursor: "ew-resize",
          touchAction: "none",
          "& *": { vectorEffect: "non-scaling-stroke" },
        }}
      >
        <rect width={W} height={H} fill="transparent" />
        <line x1={0} x2={W} y1={zero} y2={zero} stroke={C2.muted} strokeOpacity={0.4} />
        <path d={path} fill="none" stroke={C2.accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <line x1={x} x2={x} y1={0} y2={H} stroke="#fff" strokeOpacity={0.8} />
      </Box>
    </Box>
  );
}
