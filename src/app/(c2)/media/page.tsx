"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Stack, Typography } from "@mui/material";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import RefreshIcon from "@mui/icons-material/Refresh";
import { errorMessage } from "@/features/api/baseApi";
import MediaDetail, { DETAIL_WIDTH } from "@/features/media/MediaDetail";
import MediaFilters from "@/features/media/MediaFilters";
import MediaGrid from "@/features/media/MediaGrid";
import MediaMap from "@/features/media/MediaMap";
import { useListMediaInfiniteQuery, useMediaFacetsQuery, useMediaPointsQuery } from "@/features/media/mediaApi";
import type { TimePreset } from "@/features/media/query";
import { emptyFilter, type MediaFilter } from "@/features/media/types";

// Photos page (doc: หน้ารูปภาพ — every role): thumbnail grid, pins on the
// map, filters by lens / drone / time, and each file's metadata.
export default function MediaPage() {
  const [filter, setFilter] = useState<MediaFilter>(emptyFilter);
  const [preset, setPreset] = useState<TimePreset>("all");
  const [inView, setInView] = useState(false);
  const [bounds, setBounds] = useState<MediaFilter["bbox"]>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [flyTo, setFlyTo] = useState<{ lat: number; lng: number; seq: number } | null>(null);

  // The map box only narrows the grid when asked to, and only after the
  // map stops moving (moveend), so panning does not refetch on every frame.
  const listFilter = useMemo(() => ({ ...filter, bbox: inView ? bounds : null }), [filter, inView, bounds]);

  const list = useListMediaInfiniteQuery(listFilter);
  const points = useMediaPointsQuery(filter);
  // Polled: tells when Pilot 2 uploaded something new.
  const facets = useMediaFacetsQuery(undefined, { pollingInterval: 30_000, skipPollingIfUnfocused: true });

  const items = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);
  const pts = useMemo(() => points.data?.items ?? [], [points.data]);
  const sel = useMemo(() => {
    if (!selected) return null;
    const m = items.find((x) => x.id === selected) ?? pts.find((x) => x.id === selected);
    return { id: selected, lat: m?.lat ?? null, lng: m?.lng ?? null };
  }, [selected, items, pts]);

  // "New files" when the newest upload changed since the grid was loaded.
  const seenNewest = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (list.isSuccess && seenNewest.current === undefined && facets.data) seenNewest.current = facets.data.newest;
  }, [list.isSuccess, facets.data]);
  const hasNew = seenNewest.current !== undefined && facets.data && facets.data.newest !== seenNewest.current;
  const refresh = () => {
    seenNewest.current = facets.data?.newest;
    list.refetch();
    points.refetch();
  };

  const total = facets.data?.total ?? 0;

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", lg: "row" }, height: { lg: "100vh" }, minHeight: 520 }}>
      <Stack spacing={2.5} sx={{ flex: 1, minWidth: 0, p: 3, overflowY: { lg: "auto" } }}>
        <Stack direction="row" useFlexGap sx={{ alignItems: "center", flexWrap: "wrap", columnGap: 2 }}>
          <Typography variant="h5" component="h1">รูปภาพ</Typography>
          <Typography color="text.secondary" sx={{ flex: 1 }}>
            ทั้งหมด {total.toLocaleString("th-TH")} ไฟล์
            {points.data && ` · ${pts.length.toLocaleString("th-TH")} หมุดบนแผนที่${points.data.truncated ? " (แสดง 5,000 ล่าสุด)" : ""}`}
          </Typography>
          {hasNew && (
            <Chip color="primary" icon={<RefreshIcon />} label="มีไฟล์ใหม่ · โหลด" onClick={refresh} />
          )}
        </Stack>
        <MediaFilters
          filter={filter}
          onChange={(f) => {
            setFilter(f);
            setSelected(null);
          }}
          preset={preset}
          onPreset={setPreset}
          inView={inView}
          onInView={setInView}
          facets={facets.data}
        />
        <div>
          {list.error ? (
            <Alert severity="error" action={<Button onClick={() => list.refetch()}>ลองใหม่</Button>}>
              {errorMessage(list.error)}
            </Alert>
          ) : list.isLoading ? (
            <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
          ) : items.length === 0 ? (
            <Stack sx={{ alignItems: "center", py: 8, color: "text.secondary" }} spacing={1}>
              <PhotoLibraryIcon fontSize="large" />
              <Typography>
                {total === 0 ? "ยังไม่มีรูป · รูปจะขึ้นเองเมื่อรีโมตที่อนุมัติแล้วอัปโหลดจาก Pilot 2" : "ไม่มีไฟล์ตรงกับตัวกรอง"}
              </Typography>
            </Stack>
          ) : (
            <MediaGrid
              items={items}
              selected={selected}
              onSelect={setSelected}
              hasMore={!!list.hasNextPage}
              loadingMore={list.isFetchingNextPage}
              onMore={() => list.fetchNextPage()}
            />
          )}
        </div>
      </Stack>

      <Box sx={{ width: { lg: DETAIL_WIDTH }, flexShrink: 0, display: "flex", flexDirection: "column", bgcolor: "background.paper" }}>
        <Box sx={{ flex: "1 1 0", minHeight: 260 }}>
          {points.error && <Alert severity="warning" sx={{ m: 1 }}>{errorMessage(points.error)}</Alert>}
          <MediaMap points={pts} selected={sel} onSelect={setSelected} onBounds={setBounds} flyTo={flyTo} />
        </Box>
        {selected && (
          <MediaDetail
            id={selected}
            onClose={() => setSelected(null)}
            onShowOnMap={(lat, lng) => setFlyTo({ lat, lng, seq: Date.now() })}
          />
        )}
      </Box>
    </Box>
  );
}
