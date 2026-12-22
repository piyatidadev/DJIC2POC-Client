"use client";

import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Typography,
} from "@mui/material";
import { QRCodeSVG } from "qrcode.react";
import { errorMessage } from "@/features/api/baseApi";
import { C2 } from "@/theme/theme";
import {
  useCreateEnrollmentMutation,
  useListEnrollmentsQuery,
  useRevokeEnrollmentMutation,
  type Enrollment,
  type EnrollmentCode,
} from "./fleetApi";
import { countdown, isLoopback } from "./rules";
import { useNow } from "./useNow";

/** The code with its QR, countdown and the moment a controller uses it. */
function CodeView({ issued, mine }: { issued: { e: EnrollmentCode; endsAt: number }; mine?: Enrollment }) {
  const now = useNow(1000);
  const left = issued.endsAt - now;
  const url = `${window.location.origin}/pilot`;

  if (mine?.state === "used") {
    return (
      <Alert severity="success">
        รีโมต {mine.used_by_rc_sn} เชื่อมต่อแล้ว ·{" "}
        {issued.e.auto_approve ? "อนุมัติให้อัตโนมัติ" : 'กด "ตรวจสอบ" ในรายการเพื่ออนุมัติรีโมตและโดรน'}
      </Alert>
    );
  }
  if (left <= 0 || mine?.state === "expired") {
    return <Alert severity="warning">รหัสนี้หมดอายุหรือถูกยกเลิกแล้ว กรุณาออกรหัสใหม่</Alert>;
  }
  return (
    <Stack spacing={2}>
      {isLoopback(window.location.hostname) && (
        <Alert severity="warning">
          ลิงก์นี้ชี้มาที่เครื่องของคุณเอง รีโมตจริงจะเปิดไม่ได้ ให้เปิดเว็บนี้ด้วย IP ในวง LAN หรือชื่อโดเมนก่อนออกรหัส
        </Alert>
      )}
      <Stack direction="row" spacing={3} alignItems="center">
        <Box sx={{ flex: 1 }}>
          <Typography variant="body2" color="text.secondary">รหัสเชื่อมต่อ</Typography>
          <Typography sx={{ fontSize: 40, fontWeight: 600, letterSpacing: 6, color: C2.accent, lineHeight: 1.2 }}>
            {issued.e.code}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            ใช้ได้ครั้งเดียว · เหลือ {countdown(left)}
          </Typography>
        </Box>
        <Box sx={{ p: 1, bgcolor: "#fff", borderRadius: 1, lineHeight: 0 }}>
          <QRCodeSVG value={url} size={136} title={`QR ของ ${url}`} />
        </Box>
      </Stack>
      <Box component="ol" sx={{ m: 0, pl: 2.5, "& li": { mb: 0.5 } }}>
        <li>บนรีโมต เปิด Pilot 2 → Cloud Service → Open Platform</li>
        <li>
          ใส่ลิงก์ <Box component="code" sx={{ color: C2.accent, wordBreak: "break-all" }}>{url}</Box> หรือสแกน QR
        </li>
        <li>ใส่รหัสเชื่อมต่อด้านบน</li>
      </Box>
      <Typography variant="caption" color="text.secondary">
        รหัสแสดงแค่ในหน้าต่างนี้ ปิดแล้วเปิดดูอีกไม่ได้ แต่รหัสยังใช้ได้จนหมดเวลา
      </Typography>
    </Stack>
  );
}

/** "เชื่อมรีโมตใหม่": issue a one-time pairing code (admin). */
export default function EnrollDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [create, { isLoading, error, reset }] = useCreateEnrollmentMutation();
  const [revoke, revoking] = useRevokeEnrollmentMutation();
  const [auto, setAuto] = useState(false);
  const [issued, setIssued] = useState<{ e: EnrollmentCode; endsAt: number } | null>(null);

  // Polled while a code is shown, to notice when a controller uses it.
  const { data: list = [] } = useListEnrollmentsQuery(undefined, { pollingInterval: 2000, skip: !issued });
  const mine = list.find((x) => x.id === issued?.e.id);

  const close = () => {
    setIssued(null);
    setAuto(false);
    reset();
    revoking.reset();
    onClose();
  };
  const issue = async () => {
    try {
      const e = await create({ auto_approve: auto }).unwrap();
      // Lifetime from the server's own times, so a wrong PC clock does not matter.
      setIssued({ e, endsAt: Date.now() + Date.parse(e.expires_at) - Date.parse(e.created_at) });
    } catch {
      /* shown below */
    }
  };
  const cancelCode = async () => {
    if (!issued) return;
    try {
      await revoke(issued.e.id).unwrap();
      close();
    } catch {
      /* shown below */
    }
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm">
      <DialogTitle>เชื่อมรีโมตใหม่</DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {(error || revoking.error) && <Alert severity="error">{errorMessage(error ?? revoking.error)}</Alert>}
          {issued ? (
            <CodeView issued={issued} mine={mine} />
          ) : (
            <>
              <Typography variant="body2">
                ระบบจะออกรหัส 6 หลักให้นักบินใส่ใน Pilot 2 รหัสใช้ได้ครั้งเดียวและมีอายุ 15 นาที
              </Typography>
              <FormControlLabel
                control={<Checkbox checked={auto} onChange={(e) => setAuto(e.target.checked)} />}
                label="อนุมัติอัตโนมัติสำหรับอุปกรณ์ที่ใช้รหัสนี้ (สิทธิ์ดูอย่างเดียว)"
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {issued ? (
          <>
            {(!mine || mine.state === "active") && (
              <Button color="error" onClick={cancelCode} disabled={revoking.isLoading}>ยกเลิกรหัสนี้</Button>
            )}
            <Button variant="contained" onClick={close}>ปิด</Button>
          </>
        ) : (
          <>
            <Button onClick={close}>ยกเลิก</Button>
            <Button variant="contained" onClick={issue} disabled={isLoading}>ออกรหัส</Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
