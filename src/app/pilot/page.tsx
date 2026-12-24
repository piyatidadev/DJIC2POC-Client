"use client";

/**
 * Pilot 2 H5 page (doc: หน้า Pilot H5 · ลงทะเบียน fleet ขั้นที่ 2).
 *
 * The pilot opens Pilot 2 → Cloud Service → Open Platform and enters
 * https://<c2 host>/pilot. This page:
 *   1. verifies our DJI developer license with the JSBridge,
 *   2. reads the controller and aircraft SNs,
 *   3. takes the 6-digit code from the Fleet screen and calls
 *      POST /pilot-api/v1/bind,
 *   4. hands the answer to Pilot 2: the api component (host + X-Auth-Token)
 *      and the thing component (MQTT login), after which Pilot 2 connects
 *      to Mosquitto and publishes update_topo and osd by itself.
 *
 * Open /pilot?mock=1 in a desktop browser to try the flow without a
 * controller (a stand-in bridge; optional &rc=SN&ac=SN).
 */

import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import HourglassTopIcon from "@mui/icons-material/HourglassTop";
import CloudOffIcon from "@mui/icons-material/CloudOff";
import { BridgeError, Pilot, THING_CALLBACK, asBool, mockBridge } from "@/features/pilot/djiBridge";
import {
  PilotApiError,
  bind,
  getPlatform,
  getSession,
  loadBinding,
  saveBinding,
  type DeviceStatus,
  type PlatformInfo,
} from "@/features/pilot/pilotApi";
import { C2 } from "@/theme/theme";

type Stage =
  | { kind: "starting" }
  | { kind: "no-bridge" }
  | { kind: "fatal"; message: string }
  | { kind: "code" }
  | { kind: "bound"; token: string; expiresAt: string };

const statusText: Record<DeviceStatus, { label: string; color: "success" | "warning" | "error"; hint: string }> = {
  active: { label: "อนุมัติแล้ว", color: "success", hint: "ศูนย์ควบคุมเห็นสถานะของรีโมตและโดรนแล้ว" },
  pending: { label: "รออนุมัติ", color: "warning", hint: "แจ้งผู้ดูแลให้อนุมัติอุปกรณ์ในหน้าอุปกรณ์" },
  rejected: { label: "ถูกปฏิเสธ", color: "error", hint: "ขอรหัสใหม่จากผู้ดูแลแล้วเชื่อมอีกครั้ง" },
  disabled: { label: "ถูกระงับ", color: "error", hint: "ติดต่อผู้ดูแลระบบ" },
};

function message(e: unknown): string {
  if (e instanceof PilotApiError) return e.message;
  if (e instanceof BridgeError) return `Pilot 2 ตอบข้อผิดพลาด: ${e.message}`;
  return e instanceof Error ? e.message : String(e);
}

function PilotPage() {
  const q = useSearchParams();
  const mock = q.get("mock") === "1";
  const [log, setLog] = useState<string[]>([]);
  const addLog = useCallback((l: string) => setLog((x) => [...x.slice(-30), `${new Date().toLocaleTimeString()} ${l}`]), []);

  const pilot = useMemo<Pilot | null>(() => {
    if (typeof window === "undefined") return null;
    if (window.djiBridge) return new Pilot(window.djiBridge);
    if (mock) return new Pilot(mockBridge(q.get("rc") ?? "MOCKRC0000001", q.get("ac") ?? "MOCKAC0000001", addLog));
    return null;
  }, [mock, q, addLog]);

  const [stage, setStage] = useState<Stage>({ kind: "starting" });
  const [platform, setPlatform] = useState<PlatformInfo | null>(null);
  const [rcSN, setRcSN] = useState("");
  const [aircraftSN, setAircraftSN] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<DeviceStatus | null>(null);
  const [mqtt, setMqtt] = useState(false);

  // 1–2: license and SNs.
  useEffect(() => {
    if (!pilot) {
      setStage({ kind: "no-bridge" });
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const p = await getPlatform();
        if (cancelled) return;
        setPlatform(p);
        if (!mock) {
          if (!p.configured) throw new Error("เซิร์ฟเวอร์ยังไม่ได้ตั้งค่า DJI_APP_ID / DJI_APP_KEY / DJI_APP_LICENSE");
          if (!pilot.isVerified() && !pilot.verifyLicense(p.app_id, p.app_key, p.license)) {
            throw new Error("Pilot 2 ไม่ยอมรับ license ของแอป ตรวจสอบค่า DJI_APP_* บนเซิร์ฟเวอร์");
          }
        }
        const rc = pilot.rcSN();
        if (!rc) throw new Error("อ่าน SN ของรีโมตไม่ได้");
        setRcSN(rc);
        setAircraftSN(pilot.aircraftSN());
        // Reopened after a bind: components stay loaded while Pilot 2 runs.
        const saved = loadBinding(rc);
        if (saved && pilot.isLoaded("thing")) {
          setStage({ kind: "bound", token: saved.token, expiresAt: saved.expires_at });
        } else {
          setStage({ kind: "code" });
        }
      } catch (e) {
        if (!cancelled) setStage({ kind: "fatal", message: message(e) });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pilot, mock]);

  // Thing component connection, from Pilot 2's callback and by polling.
  useEffect(() => {
    if (!pilot || stage.kind !== "bound") return;
    window[THING_CALLBACK] = (c: unknown) => {
      setMqtt(asBool(c));
      addLog(`MQTT ${asBool(c) ? "เชื่อมต่อแล้ว" : "หลุด"}`);
    };
    const t = setInterval(() => setMqtt(pilot.thingConnected()), 3000);
    setMqtt(pilot.thingConnected());
    return () => clearInterval(t);
  }, [pilot, stage.kind, addLog]);

  // Approval status from the server.
  const token = stage.kind === "bound" ? stage.token : "";
  useEffect(() => {
    if (!token) return;
    let stop = false;
    const poll = async () => {
      try {
        const s = await getSession(token);
        if (!stop) setStatus(s.status);
      } catch (e) {
        if (stop) return;
        if (e instanceof PilotApiError && e.status === 401) {
          saveBinding(null);
          setStage({ kind: "code" });
          setError("การเชื่อมหมดอายุหรือถูกยกเลิก กรุณาใส่รหัสใหม่");
        } else if (e instanceof PilotApiError && e.code === "device_disabled") {
          setStatus("disabled");
        }
      }
    };
    void poll();
    const t = setInterval(poll, 10_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [token]);

  // Aircraft may be switched on after the page opened.
  const refreshAircraft = () => pilot && setAircraftSN(pilot.aircraftSN());

  // 3–4: bind and hand over to Pilot 2.
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!pilot || !platform) return;
    setBusy(true);
    setError("");
    try {
      const ac = pilot.aircraftSN();
      setAircraftSN(ac);
      const res = await bind(code, rcSN, ac);
      pilot.setWorkspace(res.workspace_id, platform.platform_name, platform.workspace_name);
      pilot.loadApi(res.api_host, res.token);
      pilot.loadThing(res.mqtt.host, res.mqtt.username, res.mqtt.password);
      saveBinding({ token: res.token, expires_at: res.expires_at, rc_sn: rcSN });
      setStatus(res.device.status);
      setCode("");
      setStage({ kind: "bound", token: res.token, expiresAt: res.expires_at });
      addLog(`เชื่อมสำเร็จ สถานะ ${res.device.status}`);
    } catch (err) {
      setError(message(err));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: "100vh", p: { xs: 2, sm: 3 }, display: "flex", justifyContent: "center", alignItems: "flex-start" }}>
      <Paper elevation={0} sx={{ p: 3, width: "100%", maxWidth: 560 }}>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h5" fontWeight={600}>
              DJI C2 <Box component="span" sx={{ color: C2.accent }}>POC</Box>
            </Typography>
            <Typography variant="body2" color="text.secondary">เชื่อมรีโมตกับศูนย์ควบคุม</Typography>
          </Box>
          {mock && <Alert severity="info">โหมดจำลอง: ไม่ได้เปิดใน Pilot 2 การเรียก JSBridge ถูกบันทึกไว้ด้านล่าง</Alert>}

          {stage.kind === "starting" && (
            <Stack direction="row" spacing={2} alignItems="center">
              <CircularProgress size={22} />
              <Typography>กำลังตรวจสอบ Pilot 2…</Typography>
            </Stack>
          )}

          {stage.kind === "no-bridge" && (
            <Alert severity="warning">
              หน้านี้ต้องเปิดใน DJI Pilot 2 (คลาวด์เซอร์วิส → Open Platform) บนรีโมต
              <br />
              สำหรับทดสอบบนคอมพิวเตอร์ เปิด <b>/pilot?mock=1</b>
            </Alert>
          )}

          {stage.kind === "fatal" && <Alert severity="error">{stage.message}</Alert>}

          {(stage.kind === "code" || stage.kind === "bound") && (
            <Stack spacing={0.5}>
              <Typography variant="body2" color="text.secondary">รีโมต</Typography>
              <Typography fontFamily="monospace" fontSize={18}>{rcSN}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ pt: 1 }}>โดรน</Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography fontFamily="monospace" fontSize={18}>{aircraftSN || "—"}</Typography>
                {!aircraftSN && (
                  <Button size="small" onClick={refreshAircraft}>อ่านอีกครั้ง</Button>
                )}
              </Stack>
              {!aircraftSN && stage.kind === "code" && (
                <Typography variant="caption" color="text.secondary">
                  เปิดโดรนก่อนก็ได้ หรือเชื่อมรีโมตไปก่อน โดรนจะถูกเพิ่มเองเมื่อเปิดเครื่อง
                </Typography>
              )}
            </Stack>
          )}

          {error && <Alert severity="error">{error}</Alert>}

          {stage.kind === "code" && (
            <Box component="form" onSubmit={submit}>
              <Stack spacing={2}>
                <TextField
                  label="รหัสเชื่อมรีโมต 6 หลัก"
                  helperText="ขอรหัสจากผู้ดูแลในหน้าอุปกรณ์ (ใช้ได้ 15 นาที ครั้งเดียว)"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  slotProps={{
                    htmlInput: {
                      inputMode: "numeric",
                      autoComplete: "one-time-code",
                      style: { fontSize: 28, letterSpacing: 10, textAlign: "center", fontFamily: "monospace" },
                    },
                  }}
                  autoFocus
                  fullWidth
                />
                <Button type="submit" variant="contained" size="large" disabled={busy || code.length !== 6}>
                  {busy ? <CircularProgress size={22} /> : "เชื่อมต่อ"}
                </Button>
              </Stack>
            </Box>
          )}

          {stage.kind === "bound" && (
            <Stack spacing={2}>
              <Divider />
              <Row
                label="การอนุมัติ"
                icon={status === "active" ? <CheckCircleIcon color="success" /> : <HourglassTopIcon color="warning" />}
              >
                {status ? (
                  <>
                    <Chip size="small" color={statusText[status].color} label={statusText[status].label} />
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                      {statusText[status].hint}
                    </Typography>
                  </>
                ) : (
                  <CircularProgress size={16} />
                )}
              </Row>
              <Row label="MQTT" icon={mqtt ? <CheckCircleIcon color="success" /> : <CloudOffIcon color="disabled" />}>
                <Typography>{mqtt ? "เชื่อมต่อแล้ว ส่งสถานะสดอยู่" : "กำลังเชื่อมต่อ…"}</Typography>
              </Row>
              <Typography variant="caption" color="text.secondary">
                การเชื่อมนี้ใช้ได้ถึง {new Date(stage.expiresAt).toLocaleString("th-TH")} ปิดหน้านี้ได้เลย
                Pilot 2 จะส่งข้อมูลต่อเองตราบที่แอปยังเปิดอยู่
              </Typography>
              <Stack direction="row" spacing={1}>
                <Button variant="contained" onClick={() => pilot?.close()}>ปิดหน้านี้</Button>
                <Button
                  onClick={() => {
                    saveBinding(null);
                    setStatus(null);
                    setStage({ kind: "code" });
                  }}
                >
                  เชื่อมใหม่ด้วยรหัสอื่น
                </Button>
              </Stack>
            </Stack>
          )}

          {mock && log.length > 0 && (
            <Box
              component="pre"
              sx={{ m: 0, p: 1.5, bgcolor: C2.bg, borderRadius: 1, fontSize: 12, overflowX: "auto", color: C2.muted }}
            >
              {log.join("\n")}
            </Box>
          )}
        </Stack>
      </Paper>
    </Box>
  );
}

function Row({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="flex-start">
      <Box sx={{ pt: 0.25 }}>{icon}</Box>
      <Box sx={{ flex: 1 }}>
        <Typography variant="body2" color="text.secondary">{label}</Typography>
        {children}
      </Box>
    </Stack>
  );
}

export default function Page() {
  return (
    <Suspense>
      <PilotPage />
    </Suspense>
  );
}
