"use client";

import { Box, Button, CircularProgress, Tooltip, Typography } from "@mui/material";
import VideocamIcon from "@mui/icons-material/Videocam";
import ImageNotSupportedIcon from "@mui/icons-material/ImageNotSupported";
import LocationOffIcon from "@mui/icons-material/LocationOff";
import { C2 } from "@/theme/theme";
import { lensColor, type MediaFile } from "./types";

export const fmtTime = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "medium" }) : "—";

interface Props {
  items: MediaFile[];
  selected: string | null;
  onSelect: (id: string) => void;
  hasMore: boolean;
  loadingMore: boolean;
  onMore: () => void;
}

/** Thumbnail grid (512 px thumbnails, shown at ~180 px). */
export default function MediaGrid({ items, selected, onSelect, hasMore, loadingMore, onMore }: Props) {
  return (
    <Box>
      <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 1.5 }}>
        {items.map((m) => {
          const on = m.id === selected;
          return (
            <Box
              key={m.id}
              role="button"
              tabIndex={0}
              aria-pressed={on}
              onClick={() => onSelect(m.id)}
              onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSelect(m.id)}
              sx={{
                position: "relative",
                aspectRatio: "4 / 3",
                borderRadius: 1.25,
                overflow: "hidden",
                cursor: "pointer",
                bgcolor: C2.bg,
                outline: on ? `3px solid ${C2.accent}` : "none",
                outlineOffset: 2,
                "&:focus-visible": { outline: `3px solid ${C2.accent}` },
                "&:hover .meta": { opacity: 1 },
              }}
            >
              {m.thumb_url ? (
                // Presigned MinIO link: next/image would proxy it through Next.js.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={m.thumb_url}
                  alt={m.name}
                  loading="lazy"
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              ) : (
                <Box sx={{ height: "100%", display: "grid", placeItems: "center", color: "text.secondary" }}>
                  {m.kind === "video" ? <VideocamIcon fontSize="large" /> : (
                    <Tooltip title="ยังไม่มีภาพย่อ (กำลังสร้าง หรือสร้างไม่สำเร็จ)">
                      <ImageNotSupportedIcon fontSize="large" />
                    </Tooltip>
                  )}
                </Box>
              )}
              {m.lens && (
                <Box
                  sx={{
                    position: "absolute", top: 8, left: 8, px: 1, py: 0.25, borderRadius: 0.75, fontSize: 12, fontWeight: 600,
                    bgcolor: lensColor[m.lens], color: C2.bg,
                  }}
                >
                  {m.lens.toUpperCase()}
                </Box>
              )}
              <Box sx={{ position: "absolute", top: 6, right: 6, display: "flex", gap: 0.5, color: "#fff" }}>
                {m.kind === "video" && m.thumb_url && <VideocamIcon sx={{ fontSize: 16 }} />}
                {m.lat == null && (
                  <Tooltip title="ไม่มีพิกัด">
                    <LocationOffIcon sx={{ fontSize: 16 }} />
                  </Tooltip>
                )}
              </Box>
              <Box
                className="meta"
                sx={{
                  position: "absolute", left: 0, right: 0, bottom: 0, px: 1, py: 0.5,
                  background: "linear-gradient(transparent, rgba(0,21,40,0.9))",
                  opacity: on ? 1 : 0.85, transition: "opacity .15s",
                }}
              >
                <Typography variant="caption" sx={{ display: "block", lineHeight: 1.3 }} noWrap>
                  {m.aircraft_callsign ?? m.aircraft_sn ?? "ไม่ทราบโดรน"}
                </Typography>
                <Typography variant="caption" sx={{ display: "block", color: "text.secondary", lineHeight: 1.3 }} noWrap>
                  {fmtTime(m.taken_at)}
                </Typography>
              </Box>
            </Box>
          );
        })}
      </Box>
      {hasMore && (
        <Box sx={{ textAlign: "center", py: 2 }}>
          <Button onClick={onMore} disabled={loadingMore} startIcon={loadingMore ? <CircularProgress size={16} /> : undefined}>
            โหลดเพิ่ม
          </Button>
        </Box>
      )}
    </Box>
  );
}
