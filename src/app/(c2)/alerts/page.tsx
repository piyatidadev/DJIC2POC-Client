"use client";

import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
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
import { useAckAlertMutation, useListAlertsInfiniteQuery, type AlertLevel, type DeviceAlert } from "@/features/alerts/alertsApi";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast } from "@/features/auth/types";
import { deviceLabel, useListDevicesQuery } from "@/features/fleet/fleetApi";
import { useAppSelector } from "@/store/store";

const LEVELS = {
  2: { label: "ร้ายแรง", color: "error" },
  1: { label: "เตือน", color: "warning" },
  0: { label: "แจ้ง", color: "info" },
} as const;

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
      <Button variant="contained" disabled={isLoading} onClick={() => ack(alert.id)}
        aria-label={`รับทราบ: ${alert.message}`}>
        รับทราบ
      </Button>
      {error && <Typography variant="caption" color="error" component="div" role="alert">{errorMessage(error)}</Typography>}
    </>
  );
}

/** แจ้งเตือน: HMS alarms, device events and zone breaches (doc: every role reads, operator acknowledges). */
export default function AlertsPage() {
  const canAck = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "operator");
  const [level, setLevel] = useState<AlertLevel | null>(null);
  const list = useListAlertsInfiniteQuery(level, {
    pollingInterval: 5000, skipPollingIfUnfocused: true, refetchOnMountOrArgChange: true,
  });
  const { data: devices = [] } = useListDevicesQuery();
  const names = useMemo(() => new Map(devices.map((d) => [d.sn, deviceLabel(d, d.sn)])), [devices]);

  // currentData: never show another level's rows while this one loads.
  const rows = list.currentData?.pages.flatMap((p) => p.items) ?? [];

  const open = rows.filter((r) => !r.ack_at);
  const done = rows.filter((r) => r.ack_at);

  return (
    <Stack spacing={3}>
      <Typography variant="h5" component="h1">แจ้งเตือน</Typography>
      <ToggleButtonGroup size="small" exclusive value={level ?? "all"} aria-label="ระดับ"
        onChange={(_, v: AlertLevel | "all" | null) => v !== null && setLevel(v === "all" ? null : v)}>
        <ToggleButton value="all">ทั้งหมด</ToggleButton>
        {([2, 1, 0] as const).map((l) => <ToggleButton key={l} value={l}>{LEVELS[l].label}</ToggleButton>)}
      </ToggleButtonGroup>
      {list.error && (
        <Alert severity="error" action={<Button onClick={() => list.refetch()}>ลองใหม่</Button>}>{errorMessage(list.error)}</Alert>
      )}
      {!list.currentData ? (
        !list.error && <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
      ) : rows.length === 0 ? (
        <Paper elevation={0} sx={{ borderRadius: 2 }}>
          <Typography color="text.secondary" sx={{ textAlign: "center", py: 8 }}>
            {level === null ? "ยังไม่มีแจ้งเตือนจากอุปกรณ์" : `ไม่มีแจ้งเตือนระดับ "${LEVELS[level].label}"`}
          </Typography>
        </Paper>
      ) : (
        <>
          <Stack component="section" aria-labelledby="open" spacing={1.25}>
            <Typography id="open" variant="h6" component="h2">รอรับทราบ</Typography>
            {open.length === 0 && (
              <Typography color="text.secondary">
                {list.hasNextPage ? "ไม่มีในรายการที่โหลดแล้ว กดโหลดเพิ่มเพื่อดูรายการเก่ากว่า" : "ไม่มีรายการรอรับทราบ"}
              </Typography>
            )}
            {open.map((r) => (
              <Paper key={r.id} elevation={0} sx={{ px: 2.5, py: 2, borderRadius: 2, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2 }}>
                <Box sx={{ width: 72, flexShrink: 0 }}>
                  <Chip size="small" label={LEVELS[r.level].label} color={LEVELS[r.level].color} />
                </Box>
                <Box sx={{ flex: "1 1 280px", minWidth: 0 }}>
                  <Typography sx={{ fontSize: 17, fontWeight: 500 }}>{r.message}</Typography>
                  <Typography variant="caption" component="div" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                    {names.get(r.sn) ?? r.sn} · {formatTime(r.ts)} · <code>{r.code}</code>
                  </Typography>
                </Box>
                <div><AckCell alert={r} canAck={canAck} /></div>
              </Paper>
            ))}
          </Stack>
          {done.length > 0 && (
            <Stack component="section" aria-labelledby="done" spacing={1.25}>
              <Typography id="done" variant="h6" component="h2">รับทราบแล้ว</Typography>
              <Paper elevation={0} sx={{ overflowX: "auto", borderRadius: 2 }}>
                <Table size="small">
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
                    {done.map((r) => (
                      <TableRow key={r.id} hover>
                        <TableCell sx={{ whiteSpace: "nowrap" }}>{formatTime(r.ts)}</TableCell>
                        <TableCell>
                          <Chip size="small" label={LEVELS[r.level].label} color={LEVELS[r.level].color} variant={r.ack_at ? "outlined" : "filled"} />
                        </TableCell>
                        <TableCell sx={{ overflowWrap: "anywhere", minWidth: 120 }}>{names.get(r.sn) ?? r.sn}</TableCell>
                        <TableCell>{r.message}</TableCell>
                        <TableCell><code>{r.code}</code></TableCell>
                        <TableCell><AckCell alert={r} canAck={canAck} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Paper>
            </Stack>
          )}
        </>
      )}
      {list.hasNextPage && (
        <Box sx={{ textAlign: "center" }}>
          <Button onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>โหลดเพิ่ม</Button>
        </Box>
      )}
    </Stack>
  );
}
