"use client";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableRow,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PlaceIcon from "@mui/icons-material/Place";
import { errorMessage } from "@/features/api/baseApi";
import { useGetMediaQuery } from "./mediaApi";
import { fmtTime } from "./MediaGrid";
import { formatBytes, formatLatLng } from "./query";
import { lensColor, lensLabel } from "./types";

export const DETAIL_WIDTH = 400;

const num = (v: number | null, unit: string, digits = 1) => (v == null ? "—" : `${v.toFixed(digits)} ${unit}`);

interface Props {
  id: string | null;
  onClose: () => void;
  onShowOnMap: (lat: number, lng: number) => void;
}

/** Side panel: the image, its metadata and links to the original. */
export default function MediaDetail({ id, onClose, onShowOnMap }: Props) {
  const { data: m, error, isFetching } = useGetMediaQuery(id ?? "", { skip: !id });

  const rows: [string, React.ReactNode][] = m
    ? [
        ["ชื่อไฟล์", <Box key="n" component="span" sx={{ wordBreak: "break-all" }}>{m.name}</Box>],
        ["โดรน", m.aircraft_callsign ? `${m.aircraft_callsign} (${m.aircraft_sn})` : m.aircraft_sn ?? "—"],
        ["รุ่น", m.aircraft_model ?? m.drone_model_key ?? "—"],
        [
          "เลนส์",
          m.lens ? (
            <Box key="l" component="span" sx={{ color: lensColor[m.lens], fontWeight: 500 }}>{lensLabel[m.lens]}</Box>
          ) : "ไม่ทราบ",
        ],
        ["กล้อง (payload)", m.payload_model_key ?? "—"],
        ["เวลาถ่าย", fmtTime(m.created_time)],
        ["อัปโหลดเมื่อ", fmtTime(m.uploaded_at)],
        ["พิกัด", formatLatLng(m.lat, m.lng)],
        ["ความสูงจากจุดขึ้นบิน", num(m.relative_alt, "ม.")],
        ["ความสูง (ellipsoid)", num(m.absolute_alt, "ม.")],
        ["ทิศกล้อง (gimbal yaw)", num(m.gimbal_yaw, "°")],
        ["ขนาดไฟล์", formatBytes(m.size_bytes)],
        ["ชนิด", `${m.kind === "video" ? "วิดีโอ" : "รูปภาพ"}${m.sub_file_type === 1 ? " · พาโนรามา" : ""}${m.is_original ? "" : " · ไม่ใช่ต้นฉบับ"}`],
        ["รีโมต", m.rc_sn ?? "—"],
      ]
    : [];

  return (
    <Paper
      elevation={0}
      sx={{ width: DETAIL_WIDTH, flexShrink: 0, display: "flex", flexDirection: "column", minHeight: 0, border: 1, borderColor: "divider" }}
    >
      <Stack direction="row" sx={{ alignItems: "center", px: 2, py: 1 }}>
        <Typography variant="subtitle1" sx={{ flex: 1 }}>รายละเอียด</Typography>
        <IconButton size="small" onClick={onClose} aria-label="ปิด"><CloseIcon /></IconButton>
      </Stack>
      <Divider />
      <Box sx={{ p: 2, overflowY: "auto", flex: 1 }}>
        {error && <Alert severity="error">{errorMessage(error)}</Alert>}
        {!m && isFetching && <Box sx={{ textAlign: "center", py: 4 }}><CircularProgress /></Box>}
        {m && (
          <Stack spacing={2}>
            <Box sx={{ borderRadius: 1, overflow: "hidden", bgcolor: "background.default", minHeight: 180, display: "grid", placeItems: "center" }}>
              {m.kind === "video" ? (
                m.url ? <video src={m.url} controls style={{ width: "100%" }} poster={m.thumb_url ?? undefined} /> : null
              ) : m.thumb_url || m.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.thumb_url ?? m.url} alt={m.name} style={{ width: "100%", display: "block" }} />
              ) : (
                <Typography color="text.secondary">ไม่มีภาพ</Typography>
              )}
            </Box>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              <Button size="small" variant="contained" startIcon={<DownloadIcon />} href={m.download_url ?? ""}
                disabled={!m.download_url}>
                ดาวน์โหลดต้นฉบับ
              </Button>
              <Button size="small" startIcon={<OpenInNewIcon />} href={m.url ?? ""} target="_blank" rel="noopener noreferrer"
                disabled={!m.url}>
                เปิดภาพเต็ม
              </Button>
              <Button size="small" startIcon={<PlaceIcon />} disabled={m.lat == null || m.lng == null}
                onClick={() => m.lat != null && m.lng != null && onShowOnMap(m.lat, m.lng)}>
                แสดงบนแผนที่
              </Button>
            </Stack>
            <Table size="small">
              <TableBody>
                {rows.map(([k, v]) => (
                  <TableRow key={k}>
                    <TableCell sx={{ color: "text.secondary", width: 150, pl: 0, verticalAlign: "top" }}>{k}</TableCell>
                    <TableCell sx={{ pr: 0 }}>{v}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Stack>
        )}
      </Box>
    </Paper>
  );
}
