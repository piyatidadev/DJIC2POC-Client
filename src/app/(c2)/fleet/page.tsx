"use client";

import { useMemo, useState } from "react";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tooltip,
  Typography,
} from "@mui/material";
import AddLinkIcon from "@mui/icons-material/AddLink";
import FlightIcon from "@mui/icons-material/Flight";
import HistoryIcon from "@mui/icons-material/History";
import SettingsRemoteIcon from "@mui/icons-material/SettingsRemote";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast } from "@/features/auth/types";
import DeviceDialog from "@/features/fleet/DeviceDialog";
import EnrollDialog from "@/features/fleet/EnrollDialog";
import {
  deviceLabel,
  useApproveDeviceMutation,
  useLatestTelemetryQuery,
  useListDevicesQuery,
  useListEnrollmentsQuery,
  useRevokeEnrollmentMutation,
  useSuspendDeviceMutation,
  type Device,
  type DeviceStatus,
} from "@/features/fleet/fleetApi";
import LinksDialog from "@/features/fleet/LinksDialog";
import { ago, capabilityLabel, deviceActions, lastSeen, statusLabel } from "@/features/fleet/rules";
import { useNow } from "@/features/fleet/useNow";
import { useAppSelector } from "@/store/store";

type Filter = "all" | DeviceStatus;
const FILTERS: Filter[] = ["all", "pending", "active", "disabled", "rejected"];
const statusColor = { pending: "warning", active: "success", disabled: "error", rejected: "default" } as const;

/** Codes that can still be used, so an admin can cancel one that leaked. */
function OpenCodes() {
  const { data = [] } = useListEnrollmentsQuery(undefined, { pollingInterval: 10_000 });
  const [revoke, { error }] = useRevokeEnrollmentMutation();
  const open = data.filter((e) => e.state === "active");
  if (!open.length && !error) return null;
  return (
    <Stack direction="row" spacing={1} useFlexGap alignItems="center" sx={{ flexWrap: "wrap" }}>
      <Typography variant="body2" color="text.secondary">รหัสที่ยังใช้ได้:</Typography>
      {open.map((e) => (
        <Tooltip key={e.id} title="กดกากบาทเพื่อยกเลิกรหัส">
          <Chip size="small" onDelete={() => revoke(e.id)}
            label={`หมดอายุ ${new Date(e.expires_at).toLocaleTimeString("th-TH", { timeStyle: "short" })}${e.auto_approve ? " · อนุมัติอัตโนมัติ" : ""}`} />
        </Tooltip>
      ))}
      {error && <Typography variant="body2" color="error">{errorMessage(error)}</Typography>}
    </Stack>
  );
}

function SuspendDialog({ device, onClose }: { device: Device; onClose: () => void }) {
  const [suspend, { isLoading, error }] = useSuspendDeviceMutation();
  const go = async () => {
    try {
      await suspend(device.sn).unwrap();
      onClose();
    } catch {
      /* shown below */
    }
  };
  return (
    <Dialog open onClose={onClose} maxWidth="xs">
      <DialogTitle>ระงับ {deviceLabel(device, device.sn)}?</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(error)}</Alert>}
        <DialogContentText>
          {device.kind === "rc"
            ? "รีโมตจะหลุดจากระบบทันทีและเชื่อมต่อใหม่ไม่ได้ สถานะของโดรนที่ต่ออยู่จะหายจากแผนที่ด้วย"
            : "ระบบจะหยุดรับข้อมูลของโดรนลำนี้ และโดรนจะหายจากแผนที่"}
          {" "}ประวัติเดิมยังอยู่ และเปิดใช้ใหม่ได้ทุกเมื่อ
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button color="error" variant="contained" onClick={go} disabled={isLoading}>ระงับ</Button>
      </DialogActions>
    </Dialog>
  );
}

/** Fleet: registered controllers and aircraft, approval queue, pairing codes. */
export default function FleetPage() {
  const isAdmin = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "admin");
  const { data: devices = [], isLoading, error } = useListDevicesQuery(undefined, { pollingInterval: 3000, refetchOnMountOrArgChange: true });
  const { data: live = [] } = useLatestTelemetryQuery(undefined, { pollingInterval: 3000 });
  const [enable, enabling] = useApproveDeviceMutation();
  const now = useNow(5000);
  const [filter, setFilter] = useState<Filter>("all");
  const [enrolling, setEnrolling] = useState(false);
  const [dialog, setDialog] = useState<{ kind: "device" | "suspend" | "links"; sn: string } | null>(null);

  const bySN = useMemo(() => new Map(devices.map((d) => [d.sn, d])), [devices]);
  const liveBySN = useMemo(() => new Map(live.map((l) => [l.sn, l])), [live]);
  const count = (f: Filter) => (f === "all" ? devices.length : devices.filter((d) => d.status === f).length);
  const rows = filter === "all" ? devices : devices.filter((d) => d.status === filter);
  const current = dialog ? bySN.get(dialog.sn) : undefined;
  const close = () => setDialog(null);

  return (
    <Stack spacing={2}>
      <Stack direction="row" alignItems="center">
        <Typography variant="h6" sx={{ flex: 1 }}>Fleet</Typography>
        <Tooltip title={isAdmin ? "" : "ต้องเป็นผู้ดูแล"}>
          <span>
            <Button variant="contained" startIcon={<AddLinkIcon />} disabled={!isAdmin} onClick={() => setEnrolling(true)}>
              เชื่อมรีโมตใหม่
            </Button>
          </span>
        </Tooltip>
      </Stack>
      {(error || enabling.error) && <Alert severity="error">{errorMessage(error ?? enabling.error)}</Alert>}
      {isAdmin && <OpenCodes />}
      <Paper elevation={0}>
        <Tabs value={filter} onChange={(_, v: Filter) => setFilter(v)} variant="scrollable">
          {FILTERS.map((f) => (
            <Tab key={f} value={f} label={`${f === "all" ? "ทั้งหมด" : statusLabel[f]} (${count(f)})`} />
          ))}
        </Tabs>
        <TableContainer>
          <Table size="small" sx={{ "& th, & td": { whiteSpace: "nowrap", px: 1 } }}>
            <TableHead>
              <TableRow>
                <TableCell>ชื่อเรียก</TableCell>
                <TableCell>รุ่น / SN</TableCell>
                <TableCell>สถานะ</TableCell>
                <TableCell>เห็นล่าสุด</TableCell>
                <TableCell>ทำได้</TableCell>
                <TableCell>จับคู่กับ</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={7}>กำลังโหลด…</TableCell></TableRow>}
              {!isLoading && !error && !rows.length && (
                <TableRow>
                  <TableCell colSpan={7} sx={{ py: 4, textAlign: "center", color: "text.secondary" }}>
                    {devices.length
                      ? "ไม่มีอุปกรณ์ในสถานะนี้"
                      : `ยังไม่มีอุปกรณ์ ${isAdmin ? 'กด "เชื่อมรีโมตใหม่" เพื่อเริ่ม' : "ให้ผู้ดูแลเชื่อมรีโมตก่อน"}`}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((d) => {
                const l = liveBySN.get(d.sn);
                const actions = deviceActions(d);
                return (
                  <TableRow key={d.sn} hover>
                    <TableCell>
                      {d.callsign ?? <Typography variant="body2" color="text.secondary">ยังไม่ตั้งชื่อ</Typography>}
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Tooltip title={d.kind === "aircraft" ? "โดรน" : "รีโมต"}>
                          {d.kind === "aircraft" ? <FlightIcon fontSize="small" /> : <SettingsRemoteIcon fontSize="small" />}
                        </Tooltip>
                        <div>
                          {d.model_name || d.model.name}
                          <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontFamily: "monospace" }}>{d.sn}</Typography>
                        </div>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Stack spacing={0.5} alignItems="flex-start">
                        <Chip size="small" label={statusLabel[d.status]} color={statusColor[d.status]} />
                        {d.status === "active" && (
                          <Chip size="small" variant="outlined" label={l?.online ? "ออนไลน์" : "ออฟไลน์"}
                            color={l?.online ? "success" : "default"} />
                        )}
                      </Stack>
                    </TableCell>
                    <TableCell>{ago(lastSeen(d, l), now)}</TableCell>
                    <TableCell>{d.kind === "aircraft" ? capabilityLabel[d.capability] : "—"}</TableCell>
                    <TableCell>{d.linked_sn ? deviceLabel(bySN.get(d.linked_sn), d.linked_sn) : "—"}</TableCell>
                    <TableCell align="right" sx={{ position: "sticky", right: 0, bgcolor: "background.paper" }}>
                      {isAdmin && actions.includes("review") && (
                        <Button size="small" variant="contained" onClick={() => setDialog({ kind: "device", sn: d.sn })}>ตรวจสอบ</Button>
                      )}
                      {isAdmin && actions.includes("edit") && (
                        <Button size="small" onClick={() => setDialog({ kind: "device", sn: d.sn })}>แก้ไข</Button>
                      )}
                      {isAdmin && actions.includes("suspend") && (
                        <Button size="small" color="error" onClick={() => setDialog({ kind: "suspend", sn: d.sn })}>ระงับ</Button>
                      )}
                      {isAdmin && actions.includes("enable") && (
                        <Button size="small" disabled={enabling.isLoading} onClick={() => enable({ sn: d.sn })}>เปิดใช้</Button>
                      )}
                      {isAdmin && !actions.length && (
                        <Typography variant="caption" color="text.secondary">ต้องเชื่อมใหม่ด้วยรหัสใหม่</Typography>
                      )}
                      <Tooltip title="ประวัติการจับคู่">
                        <IconButton size="small" aria-label={`ประวัติการจับคู่ ${d.sn}`} onClick={() => setDialog({ kind: "links", sn: d.sn })}>
                          <HistoryIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
      <Typography variant="caption" color="text.secondary">
        ข้อมูลขึ้นแผนที่เมื่ออนุมัติทั้งรีโมตและโดรนแล้ว {isAdmin ? "ทุกการเปลี่ยนแปลงถูกบันทึกใน audit" : "การอนุมัติและแก้ไขทำได้เฉพาะผู้ดูแล"}
      </Typography>
      <EnrollDialog open={enrolling} onClose={() => setEnrolling(false)} />
      {current && dialog?.kind === "device" && (
        <DeviceDialog key={current.sn} device={current} linked={current.linked_sn ? bySN.get(current.linked_sn) : undefined} onClose={close} />
      )}
      {current && dialog?.kind === "suspend" && <SuspendDialog device={current} onClose={close} />}
      {current && dialog?.kind === "links" && <LinksDialog device={current} bySN={bySN} onClose={close} />}
    </Stack>
  );
}
