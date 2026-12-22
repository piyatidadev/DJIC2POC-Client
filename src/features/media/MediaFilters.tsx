"use client";

import {
  Box,
  Button,
  Chip,
  FormControlLabel,
  MenuItem,
  Stack,
  Switch,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { presetRange, type TimePreset } from "./query";
import { LENSES, lensColor, lensLabel, type Lens, type MediaFacets, type MediaFilter } from "./types";

/** datetime-local value ("2026-12-21T10:30") ↔ ISO, in the browser's zone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null);

interface Props {
  filter: MediaFilter;
  onChange: (f: MediaFilter) => void;
  preset: TimePreset;
  onPreset: (p: TimePreset) => void;
  inView: boolean;
  onInView: (v: boolean) => void;
  facets?: MediaFacets;
}

export default function MediaFilters({ filter, onChange, preset, onPreset, inView, onInView, facets }: Props) {
  const count = (l: Lens) => facets?.lenses.find((x) => x.lens === l)?.count ?? 0;
  const toggleLens = (l: Lens) =>
    onChange({ ...filter, lenses: filter.lenses.includes(l) ? filter.lenses.filter((x) => x !== l) : [...filter.lenses, l] });
  const setPreset = (p: TimePreset | null) => {
    if (!p) return;
    onPreset(p);
    if (p !== "custom") onChange({ ...filter, ...presetRange(p) });
  };
  const dirty =
    filter.lenses.length || filter.aircraft.length || filter.kind || filter.from || filter.to || inView;

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
        <Box sx={{ color: "text.secondary", fontSize: 14, mr: 0.5 }}>เลนส์</Box>
        {LENSES.map((l) => {
          const on = filter.lenses.includes(l);
          return (
            <Chip
              key={l}
              size="small"
              label={`${lensLabel[l]} · ${count(l)}`}
              onClick={() => toggleLens(l)}
              variant={on ? "filled" : "outlined"}
              sx={{
                borderColor: lensColor[l],
                ...(on ? { bgcolor: lensColor[l], color: "#001528" } : {}),
                "&:hover": on ? { bgcolor: lensColor[l] } : {},
              }}
            />
          );
        })}
      </Stack>
      <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }}>
        <TextField
          select
          size="small"
          label="โดรน"
          sx={{ minWidth: 220 }}
          value={filter.aircraft}
          onChange={(e) => {
            const v = e.target.value as unknown as string[] | string;
            onChange({ ...filter, aircraft: typeof v === "string" ? v.split(",") : v });
          }}
          slotProps={{
            select: {
              multiple: true,
              renderValue: (v) => ((v as string[]).length ? `${(v as string[]).length} ลำ` : "ทุกลำ"),
              displayEmpty: true,
            },
            inputLabel: { shrink: true },
          }}
        >
          {(facets?.aircraft ?? []).map((a) => (
            <MenuItem key={a.sn} value={a.sn}>
              {a.callsign ?? a.sn}
              <Box component="span" sx={{ color: "text.secondary", ml: 1, fontSize: 12 }}>
                {a.callsign ? a.sn : a.model_name ?? ""} · {a.count}
              </Box>
            </MenuItem>
          ))}
          {!facets?.aircraft.length && <MenuItem disabled>ยังไม่มีรูปจากโดรนลำใด</MenuItem>}
        </TextField>

        <ToggleButtonGroup size="small" exclusive value={preset} onChange={(_, p) => setPreset(p)}>
          <ToggleButton value="24h">24 ชม.</ToggleButton>
          <ToggleButton value="7d">7 วัน</ToggleButton>
          <ToggleButton value="30d">30 วัน</ToggleButton>
          <ToggleButton value="all">ทั้งหมด</ToggleButton>
          <ToggleButton value="custom">กำหนดเอง</ToggleButton>
        </ToggleButtonGroup>
        {preset === "custom" && (
          <>
            <TextField
              size="small"
              type="datetime-local"
              label="ตั้งแต่"
              value={toLocalInput(filter.from)}
              onChange={(e) => onChange({ ...filter, from: fromLocalInput(e.target.value) })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              size="small"
              type="datetime-local"
              label="ถึง"
              value={toLocalInput(filter.to)}
              onChange={(e) => onChange({ ...filter, to: fromLocalInput(e.target.value) })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
          </>
        )}

        <TextField
          select
          size="small"
          label="ประเภท"
          sx={{ minWidth: 120 }}
          value={filter.kind}
          onChange={(e) => onChange({ ...filter, kind: e.target.value as MediaFilter["kind"] })}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">ทั้งหมด</MenuItem>
          <MenuItem value="photo">รูปภาพ</MenuItem>
          <MenuItem value="video">วิดีโอ</MenuItem>
        </TextField>

        <FormControlLabel
          control={<Switch size="small" checked={inView} onChange={(e) => onInView(e.target.checked)} />}
          label="เฉพาะในกรอบแผนที่"
        />
        {!!dirty && (
          <Button
            size="small"
            onClick={() => {
              onPreset("all");
              onInView(false);
              onChange({ lenses: [], aircraft: [], kind: "", from: null, to: null, bbox: null });
            }}
          >
            ล้างตัวกรอง
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
