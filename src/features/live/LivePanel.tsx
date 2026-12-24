"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Box, ButtonBase, Typography } from "@mui/material";
import { useListAlertsInfiniteQuery } from "@/features/alerts/alertsApi";
import type { Device } from "@/features/fleet/fleetApi";
import { capabilityLabel } from "@/features/fleet/rules";
import { C2 } from "@/theme/theme";
import { linkState, stateText, type LiveStore } from "./liveStore";
import type { Live } from "./types";

/** Re-renders at most every `ms` when the store changes, and every `ms` anyway (stale times). */
export function useThrottledVersion(store: LiveStore, ms: number): number {
  const [tick, setTick] = useState(0);
  const version = useSyncExternalStore(
    (cb) => {
      let t: ReturnType<typeof setTimeout> | null = null;
      const un = store.subscribe(() => {
        t ??= setTimeout(() => {
          t = null;
          cb();
        }, ms);
      });
      return () => {
        un();
        if (t) clearTimeout(t);
      };
    },
    () => store.version,
    () => 0,
  );
  useEffect(() => {
    const i = setInterval(() => setTick((x) => x + 1), ms * 4);
    return () => clearInterval(i);
  }, [ms]);
  return version + tick;
}

export const paneTitle = { m: 0, px: 1.5, pt: 1.25, pb: 0.5, fontSize: 13, fontWeight: 600, color: "text.secondary" } as const;
export const logRow = {
  display: "grid", gap: 0.5, py: 0.5, borderBottom: `1px dashed ${C2.line}`,
  fontFamily: "ui-monospace, Consolas, monospace", fontSize: 12.5, overflowWrap: "anywhere",
} as const;

const LEVEL_COLOR = { 0: C2.accent, 1: C2.warn, 2: C2.danger } as const;
const LEVEL_TEXT = { 0: "แจ้ง", 1: "เตือน", 2: "ร้ายแรง" } as const;

function dotColor(l: Live | undefined): string {
  const s = l ? linkState(l) : "offline";
  if (!l || s === "offline") return "#64748B";
  if (s === "stale") return C2.warn;
  return l.airborne ? C2.ok : C2.accent;
}

function LatestAlerts({ names }: { names: Map<string, string> }) {
  const { data, isError } = useListAlertsInfiniteQuery(null, {
    pollingInterval: 5000, skipPollingIfUnfocused: true, refetchOnMountOrArgChange: true,
  });
  const rows = data?.pages[0]?.items.slice(0, 5) ?? [];
  if (!rows.length) {
    return (
      <Typography variant="caption" component="p" color="text.secondary" sx={{ m: 0, px: 1.5 }}>
        {isError ? "โหลดแจ้งเตือนไม่ได้" : data ? "ยังไม่มีแจ้งเตือน" : "กำลังโหลด…"}
      </Typography>
    );
  }
  return (
    <Box component="ul" sx={{ listStyle: "none", m: 0, px: 1.5, pb: 1.5 }}>
      {rows.map((a) => (
        <Box component="li" key={a.id} sx={{ ...logRow, gridTemplateColumns: "44px 12px minmax(0, 1fr)" }}>
          <time dateTime={a.ts}>{new Date(a.ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</time>
          <Box component="span" role="img" aria-label={LEVEL_TEXT[a.level]} sx={{ color: LEVEL_COLOR[a.level] }}>•</Box>
          <span>{names.get(a.sn) ?? a.sn}: {a.message}</span>
        </Box>
      ))}
    </Box>
  );
}

interface Props {
  store: LiveStore;
  /** Approved aircraft. */
  aircraft: Device[];
  names: Map<string, string>;
  selected: string | null;
  onSelect: (sn: string) => void;
}

/** Left of the map: approved aircraft, reporting or not, and the latest alerts. */
export default function LivePanel({ store, aircraft, names, selected, onSelect }: Props) {
  useThrottledVersion(store, 500);
  return (
    <>
      <Box component="h1" sx={paneTitle}>โดรน</Box>
      {aircraft.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, py: 1 }}>
          ยังไม่มีโดรนที่อนุมัติแล้ว เชื่อมรีโมตจาก Pilot 2 แล้วอนุมัติในหน้า Fleet
        </Typography>
      )}
      <Box component="ul" sx={{ listStyle: "none", m: 0, px: 0.75, py: 0.5 }}>
        {aircraft.map((d) => {
          const l = store.get(d.sn);
          const online = !!l && linkState(l) !== "offline";
          const fly = d.capability === "fly";
          return (
            <li key={d.sn}>
              <ButtonBase
                aria-pressed={d.sn === selected}
                onClick={() => onSelect(d.sn)}
                sx={{
                  width: "100%", p: 1, borderRadius: 1, border: "1px solid transparent", textAlign: "left", fontFamily: "inherit",
                  display: "grid", gridTemplateColumns: "10px minmax(0, 1fr) auto", gap: 1, alignItems: "center",
                  "&:hover": { bgcolor: "rgba(0,180,216,.06)" },
                  "&[aria-pressed=true]": { bgcolor: "rgba(0,180,216,.13)", borderColor: C2.line },
                  "&.Mui-focusVisible": { outline: `2px solid ${C2.accent}`, outlineOffset: -2 },
                }}
              >
                <Box component="span" sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: dotColor(l) }} />
                <span>
                  <Box component="span" sx={{ display: "block", fontSize: 16, fontWeight: 500, overflowWrap: "anywhere" }}>{names.get(d.sn)}</Box>
                  <Box component="span" sx={{ display: "block", fontSize: 13, color: "text.secondary" }}>
                    {d.model_name ?? d.model.name} · {stateText(l)}
                    {online && l.battery != null && (
                      <> · <Box component="span" sx={{ color: l.battery <= 25 ? "error.main" : undefined }}>แบต {l.battery}%</Box></>
                    )}
                  </Box>
                </span>
                <Box component="span" sx={{
                  fontSize: 12, px: 1, py: 0.125, borderRadius: 99, border: "1px solid", whiteSpace: "nowrap",
                  color: fly ? C2.accent : "text.secondary", borderColor: fly ? C2.accent : C2.line,
                }}>
                  {capabilityLabel[d.capability]}
                </Box>
              </ButtonBase>
            </li>
          );
        })}
      </Box>
      <Box component="h2" sx={paneTitle}>แจ้งเตือนล่าสุด</Box>
      <LatestAlerts names={names} />
    </>
  );
}
