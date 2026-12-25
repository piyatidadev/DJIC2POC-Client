"use client";

import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { alertSource, useAckAlertMutation, useAckAllAlertsMutation, useListAlertsInfiniteQuery, type AlertLevel, type DeviceAlert } from "@/features/alerts/alertsApi";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast } from "@/features/auth/types";
import { deviceLabel, useListDevicesQuery } from "@/features/fleet/fleetApi";
import { useAppSelector } from "@/store/store";

const LEVELS = {
  2: { label: "ร้ายแรง", color: "error" },
  1: { label: "เตือน", color: "warning" },
  0: { label: "แจ้ง", color: "info" },
} as const;

const POLL = { pollingInterval: 5000, skipPollingIfUnfocused: true, refetchOnMountOrArgChange: true };

const formatTime = (iso: string) => new Date(iso).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "medium" });

function AckCell({ alert, canAck }: { alert: DeviceAlert; canAck: boolean }) {
  const [ack, { isLoading, error }] = useAckAlertMutation();
  if (alert.ack_at) {
    return (
      <Typography variant="caption" color="text.secondary">
        รับทราบแล้ว · {alert.ack_by} · {formatTime(alert.ack_at)}
      </Typography>
    );
  }
  if (!canAck) return <Typography variant="caption" color="text.secondary">รอ operator รับทราบ</Typography>;
  return (
    <>
      <Button size="small" variant="outlined" disabled={isLoading} onClick={() => ack(alert.id)}
        aria-label={`รับทราบ: ${alert.message}`}>
        รับทราบ
      </Button>
      {error && <Typography variant="caption" color="error" component="div" role="alert">{errorMessage(error)}</Typography>}
    </>
  );
}

function AlertTable({ rows, names, canAck }: { rows: DeviceAlert[]; names: Map<string, string>; canAck: boolean }) {
  return (
    <Paper elevation={0} sx={{ overflowX: "auto", borderRadius: 2 }}>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>เวลา</TableCell>
            <TableCell>ระดับ</TableCell>
            <TableCell>อุปกรณ์</TableCell>
            <TableCell>ข้อความ</TableCell>
            <TableCell>มาจาก</TableCell>
            <TableCell>รับทราบ</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.id} hover>
              <TableCell sx={{ whiteSpace: "nowrap" }}>{formatTime(r.ts)}</TableCell>
              <TableCell>
                <Chip size="small" label={LEVELS[r.level].label} color={LEVELS[r.level].color} variant={r.ack_at ? "outlined" : "filled"} />
              </TableCell>
              <TableCell sx={{ overflowWrap: "anywhere", minWidth: 120 }}>{names.get(r.sn) ?? r.sn}</TableCell>
              <TableCell sx={{ minWidth: 220 }}>{r.message}</TableCell>
              <TableCell sx={{ whiteSpace: "nowrap" }}><code>{alertSource(r.code)}</code></TableCell>
              <TableCell><AckCell alert={r} canAck={canAck} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Paper>
  );
}

function AckAllDialog({ upTo, level, onClose }: { upTo: number; level: AlertLevel | null; onClose: () => void }) {
  const [ackAll, { isLoading, error }] = useAckAllAlertsMutation();
  const submit = async () => {
    const res = await ackAll({ up_to: upTo, ...(level !== null && { level }) });
    if (!res.error) onClose();
  };
  return (
    <Dialog open onClose={onClose} maxWidth="xs">
      <DialogTitle>รับทราบทั้งหมด?</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(error)}</Alert>}
        <DialogContentText>
          รับทราบแจ้งเตือน{level === null ? "ทุกระดับ" : `ระดับ "${LEVELS[level].label}"`}ที่ค้างอยู่ทั้งหมด รวมรายการที่ยังไม่ได้โหลดขึ้นหน้าจอ ยกเลิกภายหลังไม่ได้
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button variant="contained" disabled={isLoading} onClick={submit}>รับทราบทั้งหมด</Button>
      </DialogActions>
    </Dialog>
  );
}

/** แจ้งเตือน: HMS alarms, device events and zone breaches (doc: every role reads, operator acknowledges). */
export default function AlertsPage() {
  const canAck = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "operator");
  const [level, setLevel] = useState<AlertLevel | null>(null);
  // Newest alert on screen when the dialog opened: one that arrives meanwhile is not acknowledged unseen.
  const [ackUpTo, setAckUpTo] = useState<number | null>(null);
  const byLevel = level === null ? {} : { level };
  const list = useListAlertsInfiniteQuery(byLevel, POLL);
  // Its own query: an old alert still waiting may be many pages down in the full list.
  const waiting = useListAlertsInfiniteQuery({ ...byLevel, unacked: true }, POLL);
  const error = list.error ?? waiting.error;
  const { data: devices = [] } = useListDevicesQuery();
  const names = useMemo(() => new Map(devices.map((d) => [d.sn, deviceLabel(d, d.sn)])), [devices]);

  // currentData: never show another level's rows while this one loads.
  const open = waiting.currentData?.pages.flatMap((p) => p.items) ?? [];
  const done = list.currentData?.pages.flatMap((p) => p.items).filter((r) => r.ack_at) ?? [];

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">แจ้งเตือน</Typography>
      <ToggleButtonGroup size="small" exclusive value={level ?? "all"} aria-label="ระดับ"
        onChange={(_, v: AlertLevel | "all" | null) => v !== null && setLevel(v === "all" ? null : v)}>
        <ToggleButton value="all">ทั้งหมด</ToggleButton>
        {([2, 1, 0] as const).map((l) => <ToggleButton key={l} value={l}>{LEVELS[l].label}</ToggleButton>)}
      </ToggleButtonGroup>
      {error && (
        <Alert severity="error" action={<Button onClick={() => { list.refetch(); waiting.refetch(); }}>ลองใหม่</Button>}>{errorMessage(error)}</Alert>
      )}
      {!list.currentData || !waiting.currentData ? (
        !error && <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
      ) : open.length === 0 && done.length === 0 && !list.hasNextPage ? (
        <Paper elevation={0} sx={{ borderRadius: 2 }}>
          <Typography color="text.secondary" sx={{ textAlign: "center", py: 8 }}>
            {level === null ? "ยังไม่มีแจ้งเตือนจากอุปกรณ์" : `ไม่มีแจ้งเตือนระดับ "${LEVELS[level].label}"`}
          </Typography>
        </Paper>
      ) : (
        <>
          <Stack component="section" aria-labelledby="open" spacing={1.25}>
            <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2 }}>
              <Typography id="open" variant="h6" component="h2">รอรับทราบ</Typography>
              {canAck && open.length > 1 && (
                <Button variant="outlined" onClick={() => setAckUpTo(Math.max(...open.map((r) => r.id)))}>รับทราบทั้งหมด</Button>
              )}
            </Box>
            {open.length === 0 && (
              <Typography color="text.secondary">
                {level === null ? "ไม่มีรายการรอรับทราบ" : `ไม่มีรายการรอรับทราบระดับ "${LEVELS[level].label}"`}
              </Typography>
            )}
            {open.length > 0 && <AlertTable rows={open} names={names} canAck={canAck} />}
            {waiting.hasNextPage && (
              <Box sx={{ textAlign: "center" }}>
                <Button onClick={() => waiting.fetchNextPage()} disabled={waiting.isFetchingNextPage}>โหลดรายการรอรับทราบเพิ่ม</Button>
              </Box>
            )}
          </Stack>
          {done.length > 0 && (
            <Stack component="section" aria-labelledby="done" spacing={1.25}>
              <Typography id="done" variant="h6" component="h2">รับทราบแล้ว</Typography>
              <AlertTable rows={done} names={names} canAck={canAck} />
            </Stack>
          )}
        </>
      )}
      {list.hasNextPage && (
        <Box sx={{ textAlign: "center" }}>
          <Button onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>โหลดรายการเก่ากว่า</Button>
        </Box>
      )}
      {ackUpTo !== null && <AckAllDialog upTo={ackUpTo} level={level} onClose={() => setAckUpTo(null)} />}
    </Stack>
  );
}
