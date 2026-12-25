"use client";

import { useRef, type ReactNode } from "react";
import { Alert, Box, Button, LinearProgress, Typography } from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast } from "@/features/auth/types";
import type { Device } from "@/features/fleet/fleetApi";
import type { LiveStore } from "@/features/live/liveStore";
import type { Live } from "@/features/live/types";
import { useAppSelector } from "@/store/store";
import { activeTask, endText, taskText, type ControlSession } from "./control";
import { useCameraMutation, useCommandMutation, useReleaseControlMutation, useRequestControlMutation } from "./controlApi";

const RETURNING = new Set([9, 10]); // mode_code: flying back, landing
const box = { px: 1.5, pb: 1.5, display: "grid", gap: 1 } as const;
const row = { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 } as const;

/** Buttons of the user who has control. */
function Commands({ store, session, l }: { store: LiveStore; session: ControlSession; l: Live | undefined }) {
  const [command, sent] = useCommandMutation();
  const [camera, shot] = useCameraMutation();
  const [release, releasing] = useReleaseControlMutation();
  const farthest = useRef({ id: "", m: 0 });
  const { id, aircraft_sn: sn, task } = session;
  const active = activeTask(session);
  const returning = l?.airborne && l.mode_code != null && RETURNING.has(l.mode_code);

  if (active && farthest.current.id !== active.id) farthest.current = { id: active.id, m: 0 };
  farthest.current.m = Math.max(farthest.current.m, active?.remaining_distance ?? 0);
  const done = active?.remaining_distance == null || !farthest.current.m ? null : 100 * (1 - active.remaining_distance / farthest.current.m);

  const run = (path: "flyto/stop" | "rth" | "rth/cancel", method: string) => {
    store.addLog("↓", sn, method);
    shot.reset();
    void command({ id, path });
  };
  const shoot = (action: "photo" | "gimbal_reset", method: string) => {
    store.addLog("↓", sn, method);
    sent.reset();
    void camera({ id, action });
  };
  const error = sent.error ?? shot.error ?? releasing.error;
  const unknown = (sent.data ?? shot.data)?.status === "timeout";

  return (
    <Box sx={box}>
      <Typography variant="body2" role="status">
        {returning ? "กำลังบินกลับจุดขึ้นบิน" : active ? `กำลังบินไปจุด · ${taskText(active)}` : (
          <>{task && `${taskText(task)} · `}คลิกบนแผนที่เพื่อบินไปจุดนั้น</>
        )}
      </Typography>
      {active && !returning && <LinearProgress aria-label="ระยะที่บินไปแล้ว" variant={done == null ? "indeterminate" : "determinate"} value={done ?? undefined} />}
      {/* Never disabled while in control: position data may be wrong or late, stopping must still work. */}
      <Button variant="contained" color="error" size="large" onClick={() => run("flyto/stop", "fly_to_point_stop")}>หยุด (ลอยตัว)</Button>
      <Box sx={row}>
        {returning
          ? <Button variant="outlined" color="warning" onClick={() => run("rth/cancel", "return_home_cancel")}>ยกเลิกกลับบ้าน</Button>
          : <Button variant="outlined" color="warning" onClick={() => run("rth", "return_home")}>กลับจุดขึ้นบิน</Button>}
        <Button variant="outlined" color="inherit" disabled={releasing.isLoading} onClick={() => void release(id)}>ปล่อยการควบคุม</Button>
        <Button variant="outlined" color="inherit" disabled={shot.isLoading} onClick={() => shoot("photo", "drc_camera_photo_take")}>ถ่ายรูป</Button>
        <Button variant="outlined" color="inherit" disabled={shot.isLoading} onClick={() => shoot("gimbal_reset", "drc_gimbal_reset")}>รีเซ็ต gimbal</Button>
      </Box>
      {error && <Alert severity="error">{errorMessage(error)}</Alert>}
      {unknown && <Alert severity="warning">ไม่ทราบผล: รีโมตไม่ตอบใน 10 วินาที คำสั่งอาจทำงานแล้ว ระบบไม่ส่งซ้ำให้ ดูโดรนก่อนสั่งใหม่</Alert>}
    </Box>
  );
}

/** ควบคุม: asks the pilot for control of the selected aircraft, and the commands once it is given. */
export default function ControlPanel({ store, device, l }: { store: LiveStore; device: Device; l: Live | undefined }) {
  const user = useAppSelector((s) => s.auth.user);
  const [request, requesting] = useRequestControlMutation();
  const [release, releasing] = useReleaseControlMutation();
  const session = store.control(device.sn);
  const ended = store.controlEnd(device.sn);

  if (session) {
    const mine = session.holder === user?.username;
    if (mine && session.state === "authorized") return <Commands store={store} session={session} l={l} />;
    const task = activeTask(session);
    return (
      <Box sx={box}>
        <Typography variant="body2" role="status">
          {!mine ? `${session.holder} ${session.state === "authorized" ? "ควบคุมลำนี้อยู่" : "กำลังขอสิทธิ์ลำนี้"}${task ? ` · กำลังบินไปจุด · ${taskText(task)}` : ""}`
            : "รอนักบินกดยอมรับบนรีโมต (ไม่เกิน 60 วินาที)"}
        </Typography>
        {mine && <LinearProgress aria-label="รอนักบิน" />}
        {(mine || user?.role === "admin") && (
          <Button variant="outlined" color="inherit" disabled={releasing.isLoading} onClick={() => void release(session.id)}>
            {mine ? "ยกเลิกคำขอ" : "คืนสิทธิ์ให้นักบิน"}
          </Button>
        )}
        {releasing.error && <Alert severity="error">{errorMessage(releasing.error)}</Alert>}
      </Box>
    );
  }

  let text: ReactNode;
  if (!l) text = "อุปกรณ์ออฟไลน์ ไม่มีคำสั่งที่ส่งได้";
  else if (device.model.max_capability === "view") text = `${device.model.name} ควบคุมการบินหรือกล้องผ่าน cloud ไม่ได้ ดูสถานะ ภาพสด และรูปได้`;
  else if (device.capability === "view") text = "ผู้ดูแลตั้งให้ลำนี้ดูอย่างเดียว เปลี่ยนได้ในหน้า Fleet";
  else if (device.capability === "payload") text = "ลำนี้เปิดให้คุมเฉพาะกล้อง ซึ่งระบบยังไม่รองรับ";
  else if (!roleAtLeast(user?.role, "operator")) text = "ผู้ชมดูได้อย่างเดียว ต้องเป็นผู้ควบคุมจึงขอสิทธิ์ได้";
  const notice = ended && <Alert severity={ended === "released" ? "info" : "warning"}>{endText(ended)}</Alert>;
  if (text) return <Box sx={box}>{notice}<Typography variant="body2" color="text.secondary">{text}</Typography></Box>;

  return (
    <Box sx={box}>
      {notice}
      <Typography variant="body2" color="text.secondary">ขอสิทธิ์ก่อน นักบินต้องกดยอมรับบนรีโมต</Typography>
      <Button variant="contained" disabled={requesting.isLoading} onClick={() => {
        store.addLog("↓", device.sn, "cloud_control_auth_request");
        void request(device.sn);
      }}>ขอสิทธิ์ควบคุม</Button>
      {requesting.error && <Alert severity="error">{errorMessage(requesting.error)}</Alert>}
    </Box>
  );
}
