"use client";

import { useState, type FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast } from "@/features/auth/types";
import ZoneMap from "@/features/zones/ZoneMap";
import { MAX_POINTS, MIN_POINTS, toDraft, toPolygon, ZONE_KINDS, type Zone, type ZoneDraft, type ZoneKind } from "@/features/zones/zones";
import {
  useCreateZoneMutation,
  useDeleteZoneMutation,
  useListZonesQuery,
  useUpdateZoneMutation,
} from "@/features/zones/zonesApi";
import { useAppSelector } from "@/store/store";

const KINDS: ZoneKind[] = ["allow", "nofly"];

function DraftForm({ draft, onChange, onClose }: { draft: ZoneDraft; onChange: (d: ZoneDraft) => void; onClose: () => void }) {
  const [create, creating] = useCreateZoneMutation();
  const [update, updating] = useUpdateZoneMutation();
  const busy = creating.isLoading || updating.isLoading;
  const error = creating.error ?? updating.error;
  const n = draft.points.length;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = { name: draft.name.trim(), kind: draft.kind, geom: toPolygon(draft.points) };
    try {
      await (draft.id ? update({ id: draft.id, ...body }) : create(body)).unwrap();
      onClose();
    } catch {
      /* shown below */
    }
  };

  return (
    <Stack component="form" onSubmit={submit} spacing={2}>
      <Typography variant="h6" component="h1">{draft.id ? "แก้ไขเขต" : "วาดเขตใหม่"}</Typography>
      {error && <Alert severity="error">{errorMessage(error)}</Alert>}
      <ToggleButtonGroup size="small" exclusive fullWidth value={draft.kind} aria-label="ชนิดเขต"
        onChange={(_, kind: ZoneKind | null) => kind && onChange({ ...draft, kind })}>
        {KINDS.map((k) => <ToggleButton key={k} value={k}>{ZONE_KINDS[k].label}</ToggleButton>)}
      </ToggleButtonGroup>
      <TextField label="ชื่อเขต" value={draft.name} onChange={(e) => onChange({ ...draft, name: e.target.value })}
        required autoFocus slotProps={{ htmlInput: { maxLength: 64 } }} />
      <Typography color="text.secondary" role="status">
        คลิกบนแผนที่เพื่อเพิ่มจุด ลากจุดเพื่อย้าย ({n} จุด{n < MIN_POINTS && ` ต้องมีอย่างน้อย ${MIN_POINTS}`})
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button size="small" color="secondary" variant="contained" disabled={busy || n === 0}
          onClick={() => onChange({ ...draft, points: draft.points.slice(0, -1) })}>
          ลบจุดล่าสุด
        </Button>
        <Button size="small" color="secondary" variant="contained" disabled={busy || n === 0}
          onClick={() => onChange({ ...draft, points: [] })}>
          ลบทุกจุด
        </Button>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ justifyContent: "flex-end" }}>
        <Button onClick={onClose} disabled={busy}>ยกเลิก</Button>
        <Button type="submit" variant="contained" disabled={busy || n < MIN_POINTS || !draft.name.trim()}>บันทึก</Button>
      </Stack>
    </Stack>
  );
}

function DeleteDialog({ zone, onClose }: { zone: Zone; onClose: () => void }) {
  const [remove, { isLoading, error }] = useDeleteZoneMutation();
  const submit = async () => {
    try {
      await remove(zone.id).unwrap();
      onClose();
    } catch {
      /* shown below */
    }
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>ลบเขต &quot;{zone.name}&quot;?</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{errorMessage(error)}</Alert>}
        <Typography>ลบแล้วกู้คืนไม่ได้ ถ้าต้องการหยุดใช้ชั่วคราวให้ปิดสวิตช์แทน</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>ยกเลิก</Button>
        <Button color="error" variant="contained" onClick={submit} disabled={isLoading}>ลบเขต</Button>
      </DialogActions>
    </Dialog>
  );
}

function ZoneRow({ zone, onFocus, onEdit, onDelete }: { zone: Zone; onFocus: () => void; onEdit: () => void; onDelete: () => void }) {
  const [update, { isLoading, error }] = useUpdateZoneMutation();
  const kind = ZONE_KINDS[zone.kind];
  return (
    <Box component="li" sx={{ py: 1.5, borderBottom: 1, borderColor: "divider" }}>
      <Stack direction="row" sx={{ alignItems: "center", gap: 1 }}>
        <ButtonBase onClick={onFocus} aria-label={`ดูเขต ${zone.name} บนแผนที่`}
          sx={{ flex: 1, minWidth: 0, justifyContent: "flex-start", textAlign: "left", gap: 1.5, borderRadius: 1, p: 0.5, fontFamily: "inherit" }}>
          <Box sx={{ width: 12, height: 12, borderRadius: 0.5, flexShrink: 0, bgcolor: kind.color, opacity: zone.active ? 1 : 0.4 }} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 500, overflowWrap: "anywhere" }}>{zone.name}</Typography>
            <Typography variant="caption" color="text.secondary">{kind.label}{!zone.active && " · ปิดอยู่"}</Typography>
          </Box>
        </ButtonBase>
        <Switch checked={zone.active} disabled={isLoading} onChange={(e) => update({ id: zone.id, active: e.target.checked })}
          slotProps={{ input: { "aria-label": `เปิดใช้เขต ${zone.name}` } }} />
      </Stack>
      <Stack direction="row" sx={{ pl: 2 }}>
        <Button size="small" onClick={onEdit} aria-label={`แก้ไขเขต ${zone.name}`}>แก้ไข</Button>
        <Button size="small" color="error" onClick={onDelete} aria-label={`ลบเขต ${zone.name}`}>ลบ</Button>
      </Stack>
      {error && <Typography variant="caption" color="error" component="div" role="alert">{errorMessage(error)}</Typography>}
    </Box>
  );
}

/** เขตบิน: admins draw allowed and no-fly areas and switch them on or off. */
export default function ZonesPage() {
  const isAdmin = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "admin");
  const { data: zones, error, refetch } = useListZonesQuery(undefined, { skip: !isAdmin, refetchOnMountOrArgChange: true });
  const [draft, setDraft] = useState<ZoneDraft | null>(null);
  const [deleting, setDeleting] = useState<Zone | null>(null);
  const [focus, setFocus] = useState<{ zone: Zone } | null>(null);

  if (!isAdmin) {
    return <Alert severity="warning" sx={{ m: 2 }}>หน้านี้สำหรับผู้ดูแล (admin) เท่านั้น</Alert>;
  }

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column-reverse", md: "row" }, height: { md: "100%" }, minHeight: 420 }}>
      <Box sx={{ width: { md: 360 }, flexShrink: 0, p: 2.5, overflow: "auto", bgcolor: "background.paper" }}>
        {draft ? (
          <DraftForm draft={draft} onChange={setDraft} onClose={() => setDraft(null)} />
        ) : (
          <Stack spacing={2}>
            <Stack direction="row" sx={{ alignItems: "center" }}>
              <Typography variant="h6" component="h1" sx={{ flex: 1 }}>เขตบิน</Typography>
              <Button variant="contained" onClick={() => setDraft({ id: null, name: "", kind: "nofly", points: [] })}>วาดเขตใหม่</Button>
            </Stack>
            <Alert severity="info">เขตที่เปิดอยู่แสดงบนแผนที่ปฏิบัติการด้วย ระบบจะใช้ตรวจจุดหมายเมื่อทำการสั่งบินเสร็จ</Alert>
            {error && (
              <Alert severity="error" action={<Button onClick={() => refetch()}>ลองใหม่</Button>}>{errorMessage(error)}</Alert>
            )}
            {!zones ? (
              !error && <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
            ) : zones.length === 0 ? (
              <Typography color="text.secondary" sx={{ textAlign: "center", py: 6 }}>ยังไม่มีเขตบิน</Typography>
            ) : (
              <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
                {zones.map((z) => (
                  <ZoneRow key={z.id} zone={z} onFocus={() => setFocus({ zone: z })} onDelete={() => setDeleting(z)}
                    onEdit={() => {
                      setFocus({ zone: z });
                      setDraft(toDraft(z));
                    }} />
                ))}
              </Box>
            )}
          </Stack>
        )}
      </Box>
      <Box sx={{ flex: { md: 1 }, flexShrink: 0, minWidth: 0, height: { xs: 420, md: "auto" }, position: "relative" }}>
        <Box sx={{ position: "absolute", inset: 0 }}>
          <ZoneMap
            zones={zones ?? NO_ZONES}
            draft={draft}
            focus={focus}
            onAddPoint={(p) => setDraft((d) => d && d.points.length < MAX_POINTS ? { ...d, points: [...d.points, p] } : d)}
            onMovePoint={(i, p) => setDraft((d) => d && { ...d, points: d.points.with(i, p) })}
          />
        </Box>
      </Box>
      {deleting && <DeleteDialog zone={deleting} onClose={() => setDeleting(null)} />}
    </Box>
  );
}

const NO_ZONES: Zone[] = []; // one array, so the map does not redraw on every render
