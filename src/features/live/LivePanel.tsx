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
import BatteryStdIcon from "@mui/icons-material/BatteryStd";
import { deviceName, type Device } from "@/features/fleet/fleetApi";
import { C2 } from "@/theme/theme";
import { linkState, type LiveStore } from "./liveStore";
import { modeLabel, type Live } from "./types";

/** Re-renders at most every `ms` when the store changes, and every `ms` anyway (stale times). */
function useThrottledVersion(store: LiveStore, ms: number): number {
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

function StatusChip({ l }: { l: Live | undefined }) {
  if (!l) return <Chip size="small" label="ไม่มีสัญญาณ" variant="outlined" />;
  const s = linkState(l);
  if (s === "offline") return <Chip size="small" label="ออฟไลน์" variant="outlined" />;
  if (s === "stale") return <Chip size="small" label="สัญญาณขาด" color="warning" />;
  if (l.kind === "rc") return <Chip size="small" label="ออนไลน์" color="success" variant="outlined" />;
  const mode = l.mode_code != null ? (modeLabel[l.mode_code] ?? `โหมด ${l.mode_code}`) : l.airborne ? "บินอยู่" : "จอด";
  return <Chip size="small" label={mode} color={l.airborne ? "primary" : "success"} variant={l.airborne ? "filled" : "outlined"} />;
}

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

  return (
    <Box sx={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: "divider" }}>
        <Typography fontWeight={600}>อุปกรณ์</Typography>
        <Typography variant="caption" color="text.secondary">
          บินอยู่ {flying} ลำ · ทั้งหมด {rows.length} เครื่อง
        </Typography>
      </Box>
      {rows.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
          ยังไม่มีอุปกรณ์ที่อนุมัติแล้ว เชื่อมรีโมตจาก Pilot 2 แล้วอนุมัติในหน้า Fleet
        </Typography>
      )}
      <List dense disablePadding sx={{ overflowY: "auto", flex: 1 }}>
        {rows.map(({ sn, d, l }) => {
          const kind = d?.kind ?? l?.kind;
          return (
            <ListItemButton
              key={sn}
              selected={sn === selected}
              onClick={() => onSelect(sn)}
              disabled={!l || l.lat == null}
              sx={{ display: "block", py: 1, borderBottom: 1, borderColor: "divider" }}
            >
              <Stack direction="row" spacing={1} alignItems="center">
                {kind === "aircraft" ? (
                  <FlightIcon fontSize="small" sx={{ color: l?.airborne ? C2.accent : C2.muted }} />
                ) : (
                  <SettingsRemoteIcon fontSize="small" sx={{ color: C2.muted }} />
                )}
                <Typography variant="body2" fontWeight={500} sx={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>
                  {deviceName(d, sn)}
                </Typography>
                <StatusChip l={l} />
              </Stack>
              <Typography variant="caption" color="text.secondary" component="div" sx={{ pl: 3.5 }}>
                {sn}
                {d?.model_name && d.callsign ? ` · ${d.model_name}` : ""}
              </Typography>
              {l && kind === "aircraft" && (
                <Stack direction="row" spacing={1.5} sx={{ pl: 3.5, mt: 0.5 }} flexWrap="wrap">
                  <Metric label="สูง" value={fmt(l.elevation, "ม.")} />
                  <Metric label="เร็ว" value={fmt(l.h_speed, "ม./วิ", 1)} />
                  <Metric label="ห่างจุดขึ้น" value={fmt(l.home_distance, "ม.")} />
                  <Stack direction="row" spacing={0.25} alignItems="center">
                    <BatteryStdIcon sx={{ fontSize: 14, color: (l.battery ?? 100) <= 25 ? C2.danger : C2.muted }} />
                    <Typography variant="caption">{fmt(l.battery, "%")}</Typography>
                  </Stack>
                </Stack>
              )}
              {l && kind === "rc" && (
                <Stack direction="row" spacing={1.5} sx={{ pl: 3.5, mt: 0.5 }}>
                  <Stack direction="row" spacing={0.25} alignItems="center">
                    <BatteryStdIcon sx={{ fontSize: 14, color: C2.muted }} />
                    <Typography variant="caption">{fmt(l.battery, "%")}</Typography>
                  </Stack>
                  {d?.linked_sn && (
                    <Typography variant="caption" color="text.secondary">
                      คู่กับ {deviceName(bySN.get(d.linked_sn), d.linked_sn)}
                    </Typography>
                  )}
                </Stack>
              )}
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <Typography variant="caption">
      <Box component="span" sx={{ color: "text.secondary" }}>{label} </Box>
      {value}
    </Typography>
  );
}
