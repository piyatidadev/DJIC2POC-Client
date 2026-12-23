"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { deviceName, useListDevicesQuery } from "@/features/fleet/fleetApi";
import FlightReplay from "@/features/flights/FlightReplay";
import { useListFlightsInfiniteQuery, type Flight } from "@/features/flights/flightsApi";
import { formatDuration, formatKm } from "@/features/flights/track";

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

  return (
    <Box sx={{ display: "flex", gap: 2, height: "calc(100vh - 48px - 48px)", minHeight: 520 }}>
      <Paper elevation={0} sx={{ flex: "1 1 50%", minWidth: 0, p: 2, overflow: "auto" }}>
        <Stack direction="row" sx={{ alignItems: "center", mb: 1.5, gap: 1 }}>
          <Typography variant="h6" sx={{ flex: 1 }}>เที่ยวบิน</Typography>
          <TextField
            select
            size="small"
            label="โดรน"
            sx={{ minWidth: 200 }}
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
          <Table size="small" sx={{ "& .MuiTableCell-root": { px: 0.75 } }}>
            <TableHead>
              <TableRow>
                <TableCell>ขึ้นบิน</TableCell>
                <TableCell>โดรน</TableCell>
                <TableCell align="right">นาน</TableCell>
                <TableCell align="right">ระยะ</TableCell>
                <TableCell align="right">สูงสุด</TableCell>
                <TableCell align="right">รูป</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {flights.map((f) => (
                <TableRow
                  key={f.id}
                  hover
                  selected={f.id === selected?.id}
                  onClick={() => setSelectedId(f.id)}
                  sx={{ cursor: "pointer" }}
                >
                  <TableCell>
                    {/* A real button, so the row also works from the keyboard. */}
                    <Button size="small" aria-pressed={f.id === selected?.id} sx={{ px: 0.5, textAlign: "left", lineHeight: 1.3 }}>
                      {new Date(f.started_at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}
                    </Button>
                  </TableCell>
                  <TableCell>
                    {names.get(f.aircraft_sn) ?? f.aircraft_sn}
                    {names.has(f.aircraft_sn) && names.get(f.aircraft_sn) !== f.aircraft_sn && (
                      <Typography variant="caption" color="text.secondary" component="div" sx={{ overflowWrap: "anywhere" }}>{f.aircraft_sn}</Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">{duration(f) ?? <Chip size="small" color="primary" label="กำลังบิน" />}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>{formatKm(f.distance_m)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {f.max_elevation == null ? "—" : `${Math.round(f.max_elevation)} ม.`}
                  </TableCell>
                  <TableCell align="right">{f.photo_count}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {list.hasNextPage && (
          <Box sx={{ textAlign: "center", mt: 1 }}>
            <Button onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>โหลดเพิ่ม</Button>
          </Box>
        )}
      </Paper>
      <Paper elevation={0} sx={{ flex: "1 1 50%", minWidth: 320, p: 1.5, overflow: "auto" }}>
        {selected && <FlightReplay key={selected.id} flight={selected} />}
      </Paper>
    </Box>
  );
}
