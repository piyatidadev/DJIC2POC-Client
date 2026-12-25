"use client";

import { useState } from "react";
import {
  Alert,
  Autocomplete,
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
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { actionView, emptyAuditFilter, formatDetail, type AuditFilter, type AuditType } from "@/features/audit/audit";
import { useListAuditInfiniteQuery } from "@/features/audit/auditApi";
import { roleAtLeast } from "@/features/auth/types";
import { fromLocalInput, presetRange, toLocalInput, type TimePreset } from "@/features/media/query";
import { useListUsersQuery } from "@/features/users/usersApi";
import { useAppSelector } from "@/store/store";

const TYPES: [AuditType, string][] = [
  ["", "ทั้งหมด"],
  ["auth", "เข้าระบบ"],
  ["user", "ผู้ใช้"],
  ["fleet", "อุปกรณ์"],
  ["alert", "แจ้งเตือน"],
  ["zone", "เขตบิน"],
  ["live", "ภาพสด"],
  ["control", "ควบคุม"],
  ["denied", "ถูกปฏิเสธ"],
];

const PRESETS: [TimePreset, string][] = [
  ["24h", "24 ชม."],
  ["7d", "7 วัน"],
  ["30d", "30 วัน"],
  ["all", "ทั้งหมด"],
  ["custom", "กำหนดเอง"],
];

/** Audit: who did what and when, newest first (doc: admin only). */
export default function AuditPage() {
  const me = useAppSelector((s) => s.auth.user);
  const isAdmin = roleAtLeast(me?.role, "admin");
  const [filter, setFilter] = useState<AuditFilter>(emptyAuditFilter);
  const [preset, setPreset] = useState<TimePreset>("all");
  const list = useListAuditInfiniteQuery(filter, { skip: !isAdmin, refetchOnMountOrArgChange: true });
  const { data: users = [] } = useListUsersQuery(undefined, { skip: !isAdmin });

  if (!isAdmin) {
    return <Alert severity="warning">หน้านี้สำหรับผู้ดูแล (admin) เท่านั้น</Alert>;
  }

  // currentData: never show another filter's rows while this one loads.
  const rows = list.currentData?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Stack spacing={3}>
      <Stack direction="row" sx={{ alignItems: "center" }}>
        <Typography variant="h5" component="h1" sx={{ flex: 1 }}>บันทึกการกระทำ (Audit)</Typography>
        <Button onClick={() => list.refetch()} disabled={list.isFetching}>รีเฟรช</Button>
      </Stack>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
        <ToggleButtonGroup size="small" exclusive value={filter.type} aria-label="ประเภท"
          onChange={(_, v: AuditType | null) => v !== null && setFilter({ ...filter, type: v })}>
          {TYPES.map(([v, label]) => <ToggleButton key={v} value={v}>{label}</ToggleButton>)}
        </ToggleButtonGroup>
        {/* Free text too: failed logins hold names that are not users. */}
        <Autocomplete
          freeSolo
          autoSelect
          size="small"
          sx={{ width: 220 }}
          options={users.map((u) => u.username)}
          value={filter.user || null}
          onChange={(_, v) => setFilter({ ...filter, user: v?.trim() ?? "" })}
          renderInput={(p) => <TextField {...p} label="ชื่อผู้ใช้" />}
        />
        <ToggleButtonGroup size="small" exclusive value={preset} aria-label="ช่วงเวลา"
          onChange={(_, p: TimePreset | null) => {
            if (!p) return;
            setPreset(p);
            if (p !== "custom") setFilter({ ...filter, ...presetRange(p) });
          }}>
          {PRESETS.map(([v, label]) => <ToggleButton key={v} value={v}>{label}</ToggleButton>)}
        </ToggleButtonGroup>
        {preset === "custom" && (["from", "to"] as const).map((k) => (
          <TextField
            key={k}
            size="small"
            type="datetime-local"
            label={k === "from" ? "ตั้งแต่" : "ถึง"}
            value={toLocalInput(filter[k])}
            onChange={(e) => setFilter({ ...filter, [k]: fromLocalInput(e.target.value) })}
            slotProps={{ inputLabel: { shrink: true } }}
          />
        ))}
      </Stack>
      {list.error && <Alert severity="error">{errorMessage(list.error)}</Alert>}
      <Paper elevation={0} sx={{ overflowX: "auto", borderRadius: 2 }}>
        {!list.currentData ? (
          !list.error && <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
        ) : rows.length === 0 ? (
          <Typography color="text.secondary" sx={{ textAlign: "center", py: 8 }}>ไม่มีรายการตามตัวกรองนี้</Typography>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>เวลา</TableCell>
                <TableCell>ผู้ใช้</TableCell>
                <TableCell>การกระทำ</TableCell>
                <TableCell>เป้าหมาย</TableCell>
                <TableCell>รายละเอียด</TableCell>
                <TableCell>IP</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => {
                const a = actionView(r.action);
                return (
                  <TableRow key={r.id} hover>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {new Date(r.ts).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "medium" })}
                    </TableCell>
                    <TableCell>{r.username ?? "—"}</TableCell>
                    <TableCell><Chip size="small" variant="outlined" label={a.label} color={a.tone} title={r.action} /></TableCell>
                    <TableCell sx={{ overflowWrap: "anywhere" }}>{r.target ?? "—"}</TableCell>
                    <TableCell sx={{ overflowWrap: "anywhere", color: "text.secondary" }}>{formatDetail(r.detail) || "—"}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{r.ip ?? "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Paper>
      {list.hasNextPage && (
        <Box sx={{ textAlign: "center" }}>
          <Button onClick={() => list.fetchNextPage()} disabled={list.isFetchingNextPage}>โหลดเพิ่ม</Button>
        </Box>
      )}
      <Typography variant="caption" color="text.secondary">
        บันทึกเขียนเพิ่มได้อย่างเดียว แก้หรือลบไม่ได้ · &quot;—&quot; ในช่องผู้ใช้คือระบบหรือรีโมต
      </Typography>
    </Stack>
  );
}
