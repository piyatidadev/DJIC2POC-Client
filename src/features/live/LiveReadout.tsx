"use client";

import { Box, Stack, Typography } from "@mui/material";
import { deviceName, type Device } from "@/features/fleet/fleetApi";
import { StatusChip, useThrottledVersion } from "./LivePanel";
import type { LiveStore } from "./liveStore";

interface Props {
  store: LiveStore;
  devices: Device[];
  selected: string | null;
}

/** Large readings of the selected device, under the live map. */
export default function LiveReadout({ store, devices, selected }: Props) {
  useThrottledVersion(store, 500);
  const l = selected ? store.get(selected) : undefined;
  const d = devices.find((x) => x.sn === selected);
  const kind = d?.kind ?? l?.kind;
  const battery: Reading = ["แบตเตอรี่", l?.battery, "%"];
  const readings: Reading[] = kind === "rc" ? [battery] : [
    ["สูงจากจุดขึ้น", l?.elevation, "ม."],
    ["ความเร็ว", l?.h_speed, "ม./วิ", 1],
    ["ห่างจุดขึ้น", l?.home_distance, "ม."],
    battery,
    ["ดาวเทียม", l?.gps_count, "ดวง"],
    ["ทิศหัวเครื่อง", l?.heading, "°"],
  ];

  return (
    // Fixed minimum height: the map must not resize when a device is picked.
    <Box component="section" aria-label="ค่าของอุปกรณ์ที่เลือก" sx={{ flexShrink: 0, minHeight: 140, px: 3, py: 2, bgcolor: "background.paper" }}>
      {!selected ? (
        <Typography color="text.secondary" sx={{ py: 5, textAlign: "center" }}>เลือกอุปกรณ์จากรายการหรือแผนที่เพื่อดูค่าสด</Typography>
      ) : (
        <>
          <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", alignItems: "center", columnGap: 1.5, mb: 1.5 }}>
            <Typography variant="h6" component="h2">{deviceName(d, selected)}</Typography>
            <StatusChip l={l} />
            <Typography variant="caption" color="text.secondary">
              {selected}{d?.model_name && d.callsign ? ` · ${d.model_name}` : ""}
            </Typography>
          </Stack>
          <Box component="dl" sx={{ m: 0, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(112px, 1fr))", gap: 1.5 }}>
            {readings.map(([label, value, unit, digits = 0]) => (
              <div key={label}>
                <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
                <Box component="dd" sx={{
                  m: 0, fontSize: 26, fontWeight: 500, lineHeight: 1.3, fontVariantNumeric: "tabular-nums",
                  color: label === battery[0] && (value ?? 100) <= 25 ? "error.main" : "text.primary",
                }}>
                  {value == null ? "—" : value.toFixed(digits)}{" "}
                  {value != null && <Box component="span" sx={{ fontSize: 14, fontWeight: 400, color: "text.secondary" }}>{unit}</Box>}
                </Box>
              </div>
            ))}
          </Box>
        </>
      )}
    </Box>
  );
}

type Reading = [label: string, value: number | undefined, unit: string, digits?: number];
