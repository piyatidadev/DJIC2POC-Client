"use client";

import { useMemo, useState } from "react";
import { Alert, Box, Button, CircularProgress, Slider, Stack, Typography } from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { modeLabel } from "@/features/live/types";
import { formatLatLng } from "@/features/media/query";
import AltitudeChart from "./AltitudeChart";
import FlightMap from "./FlightMap";
import { useFlightTrackQuery, type Flight, type FlightTrack } from "./flightsApi";
import { formatDuration, indexAt } from "./track";

/** Track, height graph and replay slider of one flight. Mount with key={flight.id}. */
export default function FlightReplay({ flight }: { flight: Flight }) {
  const { data, error, refetch } = useFlightTrackQuery(
    { id: flight.id, ended_at: flight.ended_at },
    { pollingInterval: flight.ended_at ? 0 : 5000, skipPollingIfUnfocused: true },
  );
  if (!data) {
    return error ? (
      <Alert severity="error" action={<Button onClick={() => refetch()}>ลองใหม่</Button>}>
        {errorMessage(error)}
      </Alert>
    ) : (
      <Box sx={{ textAlign: "center", py: 8 }}><CircularProgress /></Box>
    );
  }
  if (!data.geometry) {
    return (
      <Alert severity="info">
        {flight.ended_at ? "ไม่มีเส้นทางของเที่ยวบินนี้ ระบบอาจลบไปแล้วเพราะเก็บเส้นทางไว้จำกัดวัน" : "ยังไม่มีตำแหน่งจากเที่ยวบินนี้"}
      </Alert>
    );
  }
  return <Replay coordinates={data.geometry.coordinates} p={data.properties} />;
}

function Replay({ coordinates, p }: { coordinates: [number, number][]; p: FlightTrack["properties"] }) {
  const [t, setT] = useState(0);
  const secs = useMemo(() => {
    const start = Date.parse(p.ts[0]);
    return p.ts.map((s) => (Date.parse(s) - start) / 1000);
  }, [p.ts]);
  const total = secs[secs.length - 1];
  const i = indexAt(secs, t);
  const [lng, lat] = coordinates[i];
  const mode = p.mode_code[i];
  const num = (v: number | null, unit: string, digits = 0) => (v == null ? "—" : `${v.toFixed(digits)} ${unit}`);

  return (
    <Stack sx={{ height: "100%" }}>
      <Box sx={{ flex: 1, minHeight: 240, position: "relative" }}>
        <FlightMap coordinates={coordinates} index={i} heading={p.heading[i]} />
      </Box>
      <Box sx={{ px: 3, pt: 2, pb: 2 }}>
        <AltitudeChart secs={secs} elevation={p.elevation} t={t} onSeek={setT} />
        <Slider
          size="small"
          aria-label="เลื่อนดูย้อนหลัง"
          min={0}
          max={total}
          step={1}
          value={t}
          onChange={(_, v) => setT(v as number)}
          getAriaValueText={formatDuration}
          sx={{ display: "block" }}
        />
        <Box component="dl" sx={{ m: 0, display: "flex", flexWrap: "wrap", columnGap: 4, rowGap: 1 }}>
          <Value label="เวลา" value={`${new Date(p.ts[i]).toLocaleTimeString("th-TH")} (${formatDuration(t)} / ${formatDuration(total)})`} />
          <Value label="สูง" value={num(p.elevation[i], "ม.")} />
          <Value label="เร็ว" value={num(p.h_speed[i], "ม./วิ", 1)} />
          <Value label="แบตเตอรี่" value={num(p.battery[i], "%")} />
          <Value label="โหมด" value={mode == null ? "—" : (modeLabel[mode] ?? `โหมด ${mode}`)} />
          <Value label="พิกัด" value={formatLatLng(lat, lng)} />
        </Box>
      </Box>
    </Stack>
  );
}

function Value({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ minWidth: 72 }}>
      <Typography component="dt" variant="caption" color="text.secondary">{label}</Typography>
      <Typography component="dd" sx={{ m: 0, fontSize: 18, fontWeight: 500, lineHeight: 1.4, fontVariantNumeric: "tabular-nums" }}>{value}</Typography>
    </Box>
  );
}
