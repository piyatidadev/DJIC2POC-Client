"use client";

import { useState } from "react";
import {
  Alert, Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Slider, Typography,
} from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import type { LiveStore } from "@/features/live/liveStore";
import { useThrottledVersion } from "@/features/live/LivePanel";
import { useAppSelector } from "@/store/store";
import { C2 } from "@/theme/theme";
import { activeTask, canCommand, HEIGHT, SPEED } from "./control";
import { useCheckTargetQuery, useCommandMutation, useFlyToMutation } from "./controlApi";

function Pick({ label, unit, value, range, onChange, onCommit }: {
  label: string; unit: string; value: number; range: { min: number; max: number }; onChange: (v: number) => void; onCommit: (v: number) => void;
}) {
  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
        <span>{label}</span>
        <b>{value} {unit}</b>
      </Box>
      <Slider aria-label={label} value={value} min={range.min} max={range.max} valueLabelDisplay="off"
        getAriaValueText={(v) => `${v} ${unit}`} onChange={(_, v) => onChange(v as number)} onChangeCommitted={(_, v) => onCommit(v as number)} />
    </Box>
  );
}

/** Second step of click-to-fly: shows what the server checked, and sends only after the operator confirms. */
export default function FlyDialog({ store, sn, name, lat, lng, onClose }: {
  store: LiveStore; sn: string; name: string; lat: number; lng: number; onClose: () => void;
}) {
  useThrottledVersion(store, 250);
  const username = useAppSelector((s) => s.auth.user?.username);
  const session = store.control(sn);
  const mine = canCommand(session, username);

  const [height, setHeight] = useState(() => {
    // Keep the height it flies at, or is climbing to.
    const now = Math.round(activeTask(session)?.height_agl || (store.get(sn)?.elevation ?? 0));
    return now < HEIGHT.min ? 50 : Math.min(HEIGHT.max, now);
  });
  const [speed, setSpeed] = useState(8);
  // What the server checks: follows the sliders once they are let go.
  const [target, setTarget] = useState({ lat, lng, height_agl: height, max_speed: speed });
  const [checked, setChecked] = useState(false);
  const [fly, flying] = useFlyToMutation();
  const [command, stopping] = useCommandMutation();

  const settled = target.height_agl === height && target.max_speed === speed;
  // The aircraft moves while the dialog is open, so the checks are repeated.
  const check = useCheckTargetQuery({ id: session?.id ?? "", target }, { skip: !mine || flying.isLoading, pollingInterval: 2000 });
  const plan = settled && !check.error ? check.currentData : undefined;

  const change = (set: (v: number) => void) => (v: number) => {
    set(v);
    setChecked(false);
  };

  const send = async () => {
    if (!mine || !plan?.ok) return;
    const how = plan.method === "takeoff_to_point" ? "takeoff" : activeTask(session) ? "update" : "flyto";
    store.addLog("↓", sn, how === "update" ? "fly_to_point_update" : plan.method);
    const r = await fly({ id: session.id, target, how });
    if (!r.error) onClose(); // the panel shows the flight, also when the controller did not answer
  };

  // The dialog covers the panel's stop button.
  const stop = () => {
    if (!mine) return;
    store.addLog("↓", sn, "fly_to_point_stop");
    void command({ id: session.id, path: "flyto/stop" });
  };
  const error = stopping.error ?? flying.error ?? check.error;

  return (
    <Dialog open onClose={flying.isLoading ? undefined : onClose} fullWidth maxWidth="xs" aria-labelledby="fly-title">
      <DialogTitle id="fly-title">
        {plan?.method === "takeoff_to_point" ? "ยืนยันขึ้นบินไปจุดนี้" : "ยืนยันบินไปจุดนี้"} · {name}
      </DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 1.5 }}>
        <Typography variant="body2" sx={{ fontVariantNumeric: "tabular-nums" }}>จุดหมาย {lat.toFixed(6)}, {lng.toFixed(6)}</Typography>
        <Pick label="ความสูงเหนือจุดขึ้นบิน" unit="ม." value={height} range={HEIGHT} onChange={change(setHeight)}
          onCommit={(v) => setTarget((t) => ({ ...t, height_agl: v }))} />
        <Pick label="ความเร็วสูงสุด" unit="ม./วิ" value={speed} range={SPEED} onChange={change(setSpeed)}
          onCommit={(v) => setTarget((t) => ({ ...t, max_speed: v }))} />
        {plan && plan.target_ellipsoid !== 0 && (
          <Typography variant="body2" color="text.secondary">
            ส่งให้ DJI เป็นความสูง ellipsoid {plan.target_ellipsoid.toFixed(1)} ม. (จุดขึ้นบิน {plan.takeoff_ellipsoid.toFixed(1)} + {height})
            {" "}ระบบไม่รู้ความสูงของพื้นและสิ่งกีดขวางที่จุดหมาย
          </Typography>
        )}
        {plan?.method === "takeoff_to_point" && (
          <Typography variant="body2" color="text.secondary">โดรนจะขึ้นไปที่ 20 ม. ก่อน แล้วจึงบินไปจุดหมาย ถ้าขาดสัญญาณจะบินกลับที่ความสูง 100 ม.</Typography>
        )}
        <Box component="ul" aria-label="ผลตรวจจุดหมาย" aria-busy={!plan} sx={{ listStyle: "none", m: 0, p: 0, display: "grid", gap: 0.5, fontSize: 14, minHeight: 110, alignContent: "start" }}>
          {mine && !check.error && !plan && <li>กำลังตรวจ…</li>}
          {mine && plan?.checks.map((c) => (
            <Box component="li" key={c.text} sx={{ color: c.ok ? C2.ok : "error.main" }}>{c.ok ? "✓ ผ่าน:" : "✗ ไม่ผ่าน:"} {c.text}</Box>
          ))}
        </Box>
        {!mine && <Alert severity="error">คุณไม่มีสิทธิ์ควบคุมลำนี้แล้ว คำสั่งจะไม่ถูกส่ง</Alert>}
        {mine && error && <Alert severity="error">{errorMessage(error)}</Alert>}
        {stopping.data?.status === "timeout" && <Alert severity="warning">ไม่ทราบผลของคำสั่งหยุด: รีโมตไม่ตอบ ดูโดรนก่อนสั่งใหม่</Alert>}
        <FormControlLabel label="ตรวจจุดหมายและความสูงแล้ว"
          control={<Checkbox checked={checked} disabled={flying.isLoading} onChange={(e) => setChecked(e.target.checked)} />} />
      </DialogContent>
      <DialogActions>
        {mine && store.get(sn)?.airborne && <Button variant="contained" color="error" onClick={stop} sx={{ mr: "auto" }}>หยุด (ลอยตัว)</Button>}
        <Button color="inherit" disabled={flying.isLoading} onClick={onClose}>ยกเลิก</Button>
        <Button variant="contained" disabled={!mine || !checked || !plan?.ok || flying.isLoading} onClick={() => void send()}>
          {flying.isLoading ? "กำลังส่ง…" : "ยืนยันบิน"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
