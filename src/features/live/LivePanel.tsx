"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  Box,
  Chip,
  List,
  ListItemButton,
  Stack,
  Typography,
} from "@mui/material";
import FlightIcon from "@mui/icons-material/Flight";
import SettingsRemoteIcon from "@mui/icons-material/SettingsRemote";
import { deviceName, type Device } from "@/features/fleet/fleetApi";
import { C2 } from "@/theme/theme";
import { linkState, type LiveStore } from "./liveStore";
import { modeLabel, type Live } from "./types";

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

const fmt = (v: number | undefined, unit: string, digits = 0) => (v == null ? "—" : `${v.toFixed(digits)} ${unit}`);

export function StatusChip({ l }: { l: Live | undefined }) {
  if (!l) return <Chip size="small" label="ไม่มีสัญญาณ" variant="outlined" />;
  const s = linkState(l);
  if (s === "offline") return <Chip size="small" label="ออฟไลน์" variant="outlined" />;
  if (s === "stale") return <Chip size="small" label="สัญญาณขาด" color="warning" />;
  if (l.kind === "rc") return <Chip size="small" label="ออนไลน์" color="success" variant="outlined" />;
  const mode = l.mode_code != null ? (modeLabel[l.mode_code] ?? `โหมด ${l.mode_code}`) : l.airborne ? "บินอยู่" : "จอด";
  return <Chip size="small" label={mode} color={l.airborne ? "primary" : "success"} variant={l.airborne ? "filled" : "outlined"} />;
}

const GROUPS = ["กำลังบิน", "พร้อมใช้งาน", "รีโมต", "ออฟไลน์"] as const;

interface Props {
  store: LiveStore;
  devices: Device[];
  selected: string | null;
  onSelect: (sn: string) => void;
}

/**
 * Device list beside the map: approved aircraft first, then controllers.
 * Approved devices that are not reporting are listed too, as offline.
 */
export default function LivePanel({ store, devices, selected, onSelect }: Props) {
  useThrottledVersion(store, 500);
  const bySN = new Map(devices.map((d) => [d.sn, d]));
  const sns = new Set<string>([...devices.filter((d) => d.status === "active").map((d) => d.sn), ...store.all().map((l) => l.sn)]);
  const rows = [...sns]
    .map((sn) => ({ sn, d: bySN.get(sn), l: store.get(sn) }))
    .sort((a, b) => {
      const ka = (a.d?.kind ?? a.l?.kind) === "aircraft" ? 0 : 1;
      const kb = (b.d?.kind ?? b.l?.kind) === "aircraft" ? 0 : 1;
      const oa = a.l && linkState(a.l) !== "offline" ? 0 : 1;
      const ob = b.l && linkState(b.l) !== "offline" ? 0 : 1;
      return ka - kb || oa - ob || deviceName(a.d, a.sn).localeCompare(deviceName(b.d, b.sn));
    });
  const flying = store.all().filter((l) => l.kind === "aircraft" && l.airborne && linkState(l) !== "offline").length;

  const groups = GROUPS.map((title) => ({
    title,
    rows: rows.filter(({ d, l }) => {
      if (!l || linkState(l) === "offline") return title === "ออฟไลน์";
      if ((d?.kind ?? l.kind) === "rc") return title === "รีโมต";
      return title === (l.airborne ? "กำลังบิน" : "พร้อมใช้งาน");
    }),
  })).filter((g) => g.rows.length);

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box sx={{ px: 2.5, pt: 2.5, pb: 1.5 }}>
        <Typography variant="h6" component="h1">ปฏิบัติการ</Typography>
        <Typography variant="body2" color="text.secondary">
          บินอยู่ {flying} ลำ · ทั้งหมด {rows.length} เครื่อง
        </Typography>
      </Box>
      {rows.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ px: 2.5, py: 2 }}>
          ยังไม่มีอุปกรณ์ที่อนุมัติแล้ว เชื่อมรีโมตจาก Pilot 2 แล้วอนุมัติในหน้าอุปกรณ์
        </Typography>
      )}
      <Box sx={{ overflowY: "auto", flex: 1, px: 1.5, pb: 2 }}>
        {groups.map((g) => (
          <Box key={g.title} sx={{ mt: 1.5 }}>
            <Typography variant="caption" component="h2" color="text.secondary" sx={{ m: 0, px: 1, pb: 0.5, fontWeight: 500 }}>{g.title}</Typography>
            <List disablePadding>
              {g.rows.map(({ sn, d, l }) => {
                const kind = d?.kind ?? l?.kind;
                const low = (l?.battery ?? 100) <= 25;
                return (
                  <ListItemButton
                    key={sn}
                    selected={sn === selected}
                    onClick={() => onSelect(sn)}
                    disabled={!l || l.lat == null}
                    sx={{
                      gap: 1.5, px: 1.5, py: 1, mb: 0.5, minHeight: 64, borderRadius: 1.25,
                      "&.Mui-selected, &.Mui-selected:hover": { bgcolor: C2.raised },
                      "&.Mui-disabled": { opacity: 0.65 },
                    }}
                  >
                    {kind === "aircraft" ? (
                      <FlightIcon fontSize="small" sx={{ color: l?.airborne ? C2.accent : C2.muted }} />
                    ) : (
                      <SettingsRemoteIcon fontSize="small" sx={{ color: C2.muted }} />
                    )}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 600, lineHeight: 1.4 }}>{deviceName(d, sn)}</Typography>
                      <Typography variant="caption" color="text.secondary" component="div" noWrap>
                        {sn}
                        {d?.model_name && d.callsign ? ` · ${d.model_name}` : ""}
                      </Typography>
                      {l && kind === "rc" && d?.linked_sn && (
                        <Typography variant="caption" color="text.secondary" component="div" noWrap>
                          คู่กับ {deviceName(bySN.get(d.linked_sn), d.linked_sn)}
                        </Typography>
                      )}
                    </Box>
                    <Stack spacing={0.5} sx={{ alignItems: "flex-end", flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>
                      <StatusChip l={l} />
                      {l && (
                        <Typography variant="caption" color={low ? "error" : "text.secondary"}>
                          {kind === "aircraft" && l.airborne ? `${fmt(l.elevation, "ม.")} · ` : ""}แบต {fmt(l.battery, "%")}
                        </Typography>
                      )}
                    </Stack>
                  </ListItemButton>
                );
              })}
            </List>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
