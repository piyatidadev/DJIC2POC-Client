"use client";

import type { ReactNode } from "react";
import { Alert, Box, Button, Tooltip, Typography } from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast } from "@/features/auth/types";
import type { Device } from "@/features/fleet/fleetApi";
import { PROTOCOLS } from "@/features/video/players";
import { useListStreamsQuery, useSetLensMutation, useStartLiveMutation, useStopLiveMutation } from "@/features/video/videoApi";
import VideoPlayer from "@/features/video/VideoPlayer";
import { QUALITIES } from "@/features/video/VideoTile";
import { useAppSelector } from "@/store/store";
import { C2 } from "@/theme/theme";
import { compass, linkState, position, type LiveStore } from "./liveStore";
import { logRow, paneTitle, useThrottledVersion } from "./LivePanel";
import type { Live } from "./types";

const HD = 3; // index in QUALITIES
/** Button → DJI video_type names; the infrared one differs between DJI's documents. */
const LENSES = [
  { label: "กว้าง", types: ["wide"] },
  { label: "ซูม", types: ["zoom"] },
  { label: "ความร้อน", types: ["thermal", "ir", "infrared"] },
];

const num = (v: number | undefined, digits = 0) => (v == null ? "–" : v.toFixed(digits));

function SegButton({ label, pressed = false, disabledWhy = "", onClick }: {
  label: string; pressed?: boolean; disabledWhy?: string; onClick?: () => void;
}) {
  return (
    <Tooltip title={disabledWhy}>
      <span>
        <Button size="small" variant="outlined" color={pressed ? "primary" : "inherit"} aria-pressed={pressed} disabled={!!disabledWhy} onClick={onClick}
          sx={{ minWidth: 0, minHeight: 34, px: 1.25, py: 0.5, fontSize: 13, borderColor: pressed ? C2.accent : C2.line, bgcolor: pressed ? "rgba(0,180,216,.13)" : C2.bg }}>
          {label}
        </Button>
      </span>
    </Tooltip>
  );
}

function Video({ store, device, name, l, online }: { store: LiveStore; device: Device; name: string; l: Live | undefined; online: boolean }) {
  const operator = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "operator");
  const streams = useListStreamsQuery(undefined, { pollingInterval: 2000, skipPollingIfUnfocused: true, refetchOnMountOrArgChange: true });
  const [start, starting] = useStartLiveMutation();
  const [stop, stopping] = useStopLiveMutation();
  const [setLens, switching] = useSetLensMutation();
  const stream = streams.data?.find((s) => s.aircraft_sn === device.sn);
  const error = starting.error ?? stopping.error ?? switching.error ?? streams.error;
  const busy = starting.isLoading || stopping.isLoading || switching.isLoading;
  const playing = online && stream?.status === "live";
  const quality = stream && QUALITIES[stream.quality];

  const open = () => {
    stopping.reset();
    switching.reset();
    store.addLog("↓", device.sn, `live_start_push · video_quality ${HD}`);
    void start({ sn: device.sn, quality: HD });
  };
  const close = () => {
    starting.reset();
    switching.reset();
    store.addLog("↓", device.sn, "live_stop_push");
    void stop(device.sn);
  };
  const change = (lens: string) => {
    starting.reset();
    stopping.reset();
    store.addLog("↓", device.sn, `live_lens_change · video_type ${lens}`);
    void setLens({ sn: device.sn, lens });
  };
  const lensName = LENSES.find((x) => stream && x.types.includes(stream.lens))?.label;
  const cannot = !operator ? "ต้องเป็นผู้ควบคุม" : !online ? "อุปกรณ์ออฟไลน์" : busy ? "กำลังส่งคำสั่ง…" : "";

  return (
    <>
      <Box sx={{ mx: 1.5, borderRadius: 1, overflow: "hidden", position: "relative", aspectRatio: "16 / 9", bgcolor: "#000" }}>
        {playing ? (
          <>
            <VideoPlayer key={stream.id} streamId={stream.id} protocol="whep" label={`ภาพสดจาก ${name}`} />
            <Box sx={{
              position: "absolute", inset: 0, pointerEvents: "none", px: 1, py: 0.75, color: "#fff", fontSize: 12, fontVariantNumeric: "tabular-nums",
              textShadow: "0 1px 2px #000", display: "flex", flexDirection: "column", justifyContent: "space-between",
              "& > div": { display: "flex", flexWrap: "wrap", justifyContent: "space-between", columnGap: 1 },
            }}>
              <div><span>{name}{lensName && ` · ${lensName}`}</span><span>{PROTOCOLS.whep.label} · {PROTOCOLS.whep.delay}</span></div>
              <div>
                <span>ALT {num(l?.elevation)} ม. · SPD {num(l?.h_speed, 1)} · HDG {l?.heading == null ? "–" : compass(l.heading)}°</span>
                {quality && <span>{quality.label} · {quality.mbps} Mbps</span>}
              </div>
            </Box>
          </>
        ) : (
          <Box role="status" sx={{ height: "100%", display: "grid", placeContent: "center", justifyItems: "center", gap: 1, px: 1, textAlign: "center", color: "text.secondary", fontSize: 13 }}>
            {!online ? "ไม่มีสัญญาณภาพ · อุปกรณ์ออฟไลน์"
              : starting.isLoading ? "กำลังสั่งรีโมตให้ส่งภาพ…"
              : stream ? "รอภาพจากรีโมต…"
              : operator ? <Button size="small" variant="contained" onClick={open}>เปิดภาพสด</Button>
              : "ภาพปิดอยู่"}
          </Box>
        )}
      </Box>
      <Box role="group" aria-label="เลนส์และคุณภาพภาพ" sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, px: 1.5, py: 1 }}>
        {LENSES.map(({ label, types }) => {
          const type = types.find((t) => stream?.lenses?.includes(t));
          const pressed = !!type && stream?.lens === type;
          return (
            <SegButton key={label} label={label} pressed={pressed} onClick={() => type && !pressed && change(type)}
              disabledWhy={cannot || (!stream ? "เปิดภาพสดก่อน" : !type ? "กล้องนี้ไม่มีเลนส์นี้" : "")} />
          );
        })}
        <SegButton label="คุณภาพ HD" pressed={stream?.quality === HD} disabledWhy={cannot} onClick={() => stream?.quality !== HD && open()} />
        {stream && operator && <SegButton label="ปิดภาพ" disabledWhy={busy ? cannot : ""} onClick={close} />}
      </Box>
      {error && <Alert severity="error" sx={{ mx: 1.5, mb: 1 }}>{errorMessage(error)}</Alert>}
    </>
  );
}

function Tile({ label, value, unit, wide, low }: { label: string; value: string; unit?: string; wide?: boolean; low?: boolean }) {
  return (
    <Box sx={{ gridColumn: wide ? "1 / -1" : undefined, bgcolor: C2.bg, borderRadius: 1, px: 1.25, py: 0.75 }}>
      <Box component="dt" sx={{ fontSize: 12.5, color: "text.secondary" }}>{label}</Box>
      <Box component="dd" sx={{ m: 0, fontSize: 18, fontWeight: 600, lineHeight: 1.5, fontVariantNumeric: "tabular-nums", color: low ? "error.main" : undefined }}>
        {value} {unit && <Box component="span" sx={{ fontSize: 14, fontWeight: 400, color: "text.primary" }}>{unit}</Box>}
      </Box>
    </Box>
  );
}

function Control({ device, online }: { device: Device; online: boolean }) {
  const operator = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "operator");
  let text: ReactNode;
  if (!online) text = "อุปกรณ์ออฟไลน์ ไม่มีคำสั่งที่ส่งได้";
  else if (device.model.max_capability === "view") text = `${device.model.name} ควบคุมการบินหรือกล้องผ่าน cloud ไม่ได้ ดูสถานะ ภาพสด และรูปได้`;
  else if (device.capability === "view") text = "ผู้ดูแลตั้งให้ลำนี้ดูอย่างเดียว เปลี่ยนได้ในหน้า Fleet";
  else if (!operator) text = "ผู้ชมดูได้อย่างเดียว ต้องเป็นผู้ควบคุมจึงขอสิทธิ์ได้";
  if (text) return <Typography variant="body2" color="text.secondary" sx={{ px: 1.5, pb: 1.5 }}>{text}</Typography>;

  const payload = device.capability === "payload";
  return (
    <Box sx={{ px: 1.5, pb: 1.5, display: "grid", gap: 1 }}>
      <Typography variant="body2" color="text.secondary">
        {payload ? "รุ่นนี้คุมได้เฉพาะกล้องและ gimbal" : "ขอสิทธิ์ก่อน นักบินต้องกดยอมรับบนรีโมต"}
      </Typography>
      {/* Disabled until c2-server has the control module: never pretend to send a flight command. */}
      <Button variant="contained" disabled aria-describedby="control-why">{payload ? "ขอสิทธิ์คุมกล้อง" : "ขอสิทธิ์ควบคุม"}</Button>
      <Typography id="control-why" variant="caption" color="text.secondary">ยังใช้ไม่ได้: server ยังไม่มีโมดูลควบคุม (Sprint 3)</Typography>
    </Box>
  );
}

/** Right of the map: picture, readings, control and log of the selected aircraft. */
export default function DronePanel({ store, device, names }: { store: LiveStore; device: Device | undefined; names: Map<string, string> }) {
  useThrottledVersion(store, 500);
  const name = device && (names.get(device.sn) ?? device.sn);
  const live = device && store.get(device.sn);
  const online = !!live && linkState(live) !== "offline";
  const l = online ? live : undefined; // an offline aircraft's last values would look current
  const pos = position(l);

  return (
    <>
      {device && name ? (
        <>
          <Box component="h2" sx={paneTitle}>{name} · {device.model_name ?? device.model.name}</Box>
          <Video key={device.sn} store={store} device={device} name={name} l={l} online={online} />
          <Box component="dl" sx={{ m: 0, px: 1.5, pb: 1.25, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.75 }}>
            <Tile label="ความสูงเหนือจุดขึ้น" value={num(l?.elevation, 1)} unit="ม." />
            <Tile label="ความเร็วแนวราบ" value={num(l?.h_speed, 1)} unit="ม./วิ" />
            <Tile label="ความเร็วแนวดิ่ง" value={num(l?.v_speed, 1)} unit="ม./วิ" />
            <Tile label="ทิศ" value={l?.heading == null ? "–" : String(compass(l.heading))} unit="°" />
            <Tile label="แบตเตอรี่" value={num(l?.battery)} unit="%" low={(l?.battery ?? 100) <= 25} />
            <Tile label="ห่างจุดขึ้นบิน" value={num(l?.home_distance)} unit="ม." />
            <Tile label="ดาวเทียม" value={num(l?.gps_count)} unit="ดวง" />
            <Tile label="พิกัด" value={pos ? `${pos[1].toFixed(5)}, ${pos[0].toFixed(5)}` : "–"} wide />
          </Box>
          <Box component="h2" sx={paneTitle}>ควบคุม</Box>
          <Control device={device} online={online} />
        </>
      ) : (
        <Typography color="text.secondary" sx={{ px: 1.5, py: 5, textAlign: "center" }}>เลือกโดรนจากรายการหรือแผนที่เพื่อดูค่าสด</Typography>
      )}
      <Box component="h2" sx={paneTitle}>บันทึก MQTT / WebSocket</Box>
      <Box component="ul" sx={{ listStyle: "none", m: 0, px: 1.5, pb: 1.5 }}>
        {store.log.map((e) => (
          <Box component="li" key={e.id} sx={{ ...logRow, gridTemplateColumns: "62px 14px minmax(0, 1fr)" }}>
            <span>{new Date(e.at).toLocaleTimeString("en-GB")}</span>
            <Box component="span" sx={{ color: e.dir === "↑" ? C2.ok : C2.accent }}>{e.dir}</Box>
            <span>{e.sn && `${names.get(e.sn) ?? e.sn} · `}{e.text}</span>
          </Box>
        ))}
      </Box>
    </>
  );
}
