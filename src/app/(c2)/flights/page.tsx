"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  ListItemButton,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { deviceName, useListDevicesQuery } from "@/features/fleet/fleetApi";
import FlightReplay from "@/features/flights/FlightReplay";
import { useListFlightsInfiniteQuery, type Flight } from "@/features/flights/flightsApi";
import { formatDuration, formatKm } from "@/features/flights/track";
import { C2 } from "@/theme/theme";

const duration = (f: Flight) => (f.ended_at ? formatDuration((Date.parse(f.ended_at) - Date.parse(f.started_at)) / 1000) : null);

/** เที่ยวบิน: past flights with track, height graph and replay (doc: every role). */
export default function FlightsPage() {
  const [aircraft, setAircraft] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const list = useListFlightsInfiniteQuery(aircraft, { pollingInterval: 30_000, skipPollingIfUnfocused: true });
  const { data: devices = [] } = useListDevicesQuery();
  const names = useMemo(() => new Map(devices.map((d) => [d.sn, deviceName(d, d.sn)])), [devices]);

  // currentData: never show another aircraft's flights while a filter loads.
  const flights = useMemo(() => list.currentData?.pages.flatMap((p) => p.items) ?? [], [list.currentData]);
  const selected = flights.find((f) => f.id === selectedId) ?? flights[0];
  // Keep the flight on screen: a new takeoff at the top of the list must not
  // replace the one being replayed.
  useEffect(() => {
    if (selected) setSelectedId(selected.id);
  }, [selected]);

  const days = new Map<string, Flight[]>();
  for (const f of flights) {
    const day = new Date(f.started_at).toLocaleDateString("th-TH", { dateStyle: "medium" });
    days.set(day, [...(days.get(day) ?? []), f]);
  }

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, height: { md: "100vh" }, minHeight: 520 }}>
      <Box sx={{ width: { md: 380 }, maxHeight: { xs: 420, md: "none" }, flexShrink: 0, px: 1.5, py: 2.5, overflow: "auto", bgcolor: "background.paper" }}>
        <Stack direction="row" sx={{ alignItems: "center", px: 1, mb: 1.5, gap: 2 }}>
          <Typography variant="h6" component="h1" sx={{ flex: 1 }}>เที่ยวบิน</Typography>
          <TextField
            select
            size="small"
            label="โดรน"
            sx={{ minWidth: 180 }}
            value={aircraft}
            onChange={(e) => setAircraft(e.target.value)}
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          >
            <MenuItem value="">ทุกลำ</MenuItem>
            {devices.filter((d) => d.kind === "aircraft").map((d) => (
              <MenuItem key={d.sn} value={d.sn}>
                {deviceName(d, d.sn)}
                {deviceName(d, d.sn) !== d.sn && (
                  <Box component="span" sx={{ color: "text.secondary", ml: 1, fontSize: 12 }}>{d.sn}</Box>
                )}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        {list.error && (
          <Alert severity="error" sx={{ mb: 1 }} action={<Button onClick={() => list.refetch()}>ลองใหม่</Button>}>
            {errorMessage(list.error)}
          </Alert>
        )}
        {!list.currentData ? (
          !list.error && <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
        ) : flights.length === 0 ? (
          <Typography color="text.secondary" sx={{ textAlign: "center", py: 8 }}>
            {aircraft ? "โดรนลำนี้ยังไม่มีเที่ยวบิน" : "ยังไม่มีเที่ยวบิน · ระบบบันทึกเองเมื่อโดรนที่อนุมัติแล้วขึ้นบิน"}
          </Typography>
        ) : (
          [...days].map(([day, items]) => (
            <Box key={day} sx={{ mt: 1.5 }}>
              <Typography variant="caption" component="h2" color="text.secondary" sx={{ m: 0, px: 1, pb: 0.5, fontWeight: 500 }}>{day}</Typography>
              {items.map((f) => (
                <ListItemButton
                  key={f.id}
                  component="button"
                  selected={f.id === selected?.id}
                  aria-pressed={f.id === selected?.id}
                  onClick={() => setSelectedId(f.id)}
                  sx={{
                    width: "100%", gap: 1.75, px: 1.5, py: 1, mb: 0.5, border: 0, borderRadius: 1.25, bgcolor: "transparent",
                    color: "inherit", font: "inherit", textAlign: "left", fontVariantNumeric: "tabular-nums",
                    "&.Mui-selected, &.Mui-selected:hover": { bgcolor: C2.raised },
                  }}
                >
                  <Typography component="span" sx={{ fontSize: 18, fontWeight: 500 }}>
                    {new Date(f.started_at).toLocaleTimeString("th-TH", { timeStyle: "short" })}
                  </Typography>
                  <Box component="span" sx={{ flex: 1, minWidth: 0 }}>
                    <Typography component="span" noWrap sx={{ display: "block", fontWeight: 600, lineHeight: 1.4 }}>
                      {names.get(f.aircraft_sn) ?? f.aircraft_sn}
                    </Typography>
                    {names.has(f.aircraft_sn) && names.get(f.aircraft_sn) !== f.aircraft_sn && (
                      <Typography variant="caption" color="text.secondary" component="span" noWrap sx={{ display: "block" }}>{f.aircraft_sn}</Typography>
                    )}
                    <Typography variant="caption" color="text.secondary" component="span" sx={{ display: "block" }}>
                      {formatKm(f.distance_m)} · สูงสุด {f.max_elevation == null ? "—" : `${Math.round(f.max_elevation)} ม.`}
                    </Typography>
                  </Box>
                  <Box component="span" sx={{ textAlign: "right", flexShrink: 0 }}>
                    {duration(f) ?? <Chip component="span" size="small" color="primary" label="กำลังบิน" />}
                    <Typography variant="caption" color="text.secondary" component="span" sx={{ display: "block" }}>{f.photo_count} รูป</Typography>
                  </Box>
                </ListItemButton>
              ))}
            </Box>
          ))
        )}
        {list.hasNextPage && (
          <Box sx={{ textAlign: "center", mt: 1 }}>
            <Button onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>โหลดเพิ่ม</Button>
          </Box>
        )}
      </Box>
      <Box component="section" aria-label="ดูย้อนหลัง" sx={{ flex: 1, minWidth: 0, minHeight: { xs: 640, md: 0 }, display: "flex", flexDirection: "column", overflow: "auto" }}>
        {selected && (
          <>
            <Typography variant="h6" component="h2" sx={{ px: 3, py: 1.75 }}>
              {names.get(selected.aircraft_sn) ?? selected.aircraft_sn}
              <Typography component="span" color="text.secondary" sx={{ ml: 1.5 }}>
                ขึ้นบิน {new Date(selected.started_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })}
              </Typography>
            </Typography>
            <Box sx={{ flex: 1, minHeight: 0 }}>
              <FlightReplay key={selected.id} flight={selected} />
            </Box>
          </>
        )}
      </Box>
    </Box>
  );
}
