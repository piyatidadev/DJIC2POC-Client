"use client";

import { useState } from "react";
import { Alert, Box, Button, Chip, MenuItem, Paper, TextField, Typography } from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { deviceLabel, type Device } from "@/features/fleet/fleetApi";
import { PROTOCOLS, type Protocol } from "./players";
import VideoPlayer from "./VideoPlayer";
import { useStartLiveMutation, useStopLiveMutation, type LiveStream } from "./videoApi";

/** DJI video_quality → label and nominal bitrate. */
export const QUALITIES = [
  { label: "ปรับเอง", mbps: 1.5 },
  { label: "ลื่น 540p", mbps: 0.5 },
  { label: "SD 720p", mbps: 1 },
  { label: "HD 720p", mbps: 1.5 },
  { label: "UHD 1080p", mbps: 3 },
] as const;

interface Props {
  device: Device;
  stream: LiveStream | undefined;
  canControl: boolean;
}

/** One aircraft on the video wall. */
export default function VideoTile({ device, stream, canControl }: Props) {
  const [protocol, setProtocol] = useState<Protocol>("whep");
  const [picked, setPicked] = useState(3);
  const [start, starting] = useStartLiveMutation();
  const [stop, stopping] = useStopLiveMutation();
  const name = deviceLabel(device, device.sn);
  const busy = starting.isLoading || stopping.isLoading;
  const error = starting.error ?? stopping.error;
  const quality = starting.isLoading ? picked : (stream?.quality ?? picked);

  const open = (q: number) => {
    stopping.reset();
    void start({ sn: device.sn, quality: q });
  };
  const close = () => {
    starting.reset();
    void stop(device.sn);
  };

  return (
    <Paper component="section" elevation={0} aria-label={name} sx={{ borderRadius: 2, overflow: "hidden" }}>
      <Box sx={{ position: "relative", aspectRatio: "16 / 9", bgcolor: "#000" }}>
        {stream?.status === "live" ? (
          <>
            <VideoPlayer key={`${stream.id} ${protocol}`} streamId={stream.id} protocol={protocol} label={`ภาพสดจาก ${name}`} />
            <Chip size="small" label={`${PROTOCOLS[protocol].label} · ${PROTOCOLS[protocol].delay}`}
              sx={{ position: "absolute", top: 12, right: 12, bgcolor: "rgba(0,21,40,.8)" }} />
          </>
        ) : (
          <Box role="status" sx={{ height: "100%", display: "grid", placeContent: "center", px: 2, textAlign: "center" }}>
            <Typography color="text.secondary">
              {starting.isLoading ? "กำลังสั่งรีโมตให้ส่งภาพ…" : stream ? "รอภาพจากรีโมต…" : "ปิดอยู่"}
            </Typography>
          </Box>
        )}
      </Box>
      <Box sx={{ p: 2, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <Typography component="h2" sx={{ flex: "1 1 160px", minWidth: 0, fontWeight: 600, overflowWrap: "anywhere" }}>{name}</Typography>
        <TextField select size="small" label="คุณภาพ" value={quality} disabled={!canControl || busy} sx={{ width: 150 }}
          onChange={(e) => {
            const q = Number(e.target.value);
            setPicked(q);
            if (stream) open(q); // the server restarts the stream with it
          }}>
          {QUALITIES.map((q, i) => <MenuItem key={q.label} value={i}>{q.label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="โปรโตคอล" value={protocol} sx={{ width: 130 }}
          onChange={(e) => setProtocol(e.target.value as Protocol)}>
          {Object.entries(PROTOCOLS).map(([k, p]) => <MenuItem key={k} value={k}>{p.label}</MenuItem>)}
        </TextField>
        {canControl && (
          <Button variant="contained" color={stream ? "secondary" : "primary"} disabled={busy}
            aria-label={`${stream ? "ปิด" : "เปิด"}ภาพสด ${name}`} onClick={() => (stream ? close() : open(picked))}>
            {stream ? "ปิดภาพ" : "เปิดภาพ"}
          </Button>
        )}
      </Box>
      {error && <Alert severity="error" sx={{ borderRadius: 0 }}>{errorMessage(error)}</Alert>}
    </Paper>
  );
}
