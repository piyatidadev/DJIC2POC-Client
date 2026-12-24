"use client";

import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast } from "@/features/auth/types";
import { useListDevicesQuery } from "@/features/fleet/fleetApi";
import { useListStreamsQuery } from "@/features/video/videoApi";
import VideoTile, { QUALITIES } from "@/features/video/VideoTile";
import { useAppSelector } from "@/store/store";

/** ภาพสด: video wall (doc: every role watches, operator opens and closes). */
export default function VideoPage() {
  const canControl = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "operator");
  const devices = useListDevicesQuery({ status: "active" }, { pollingInterval: 30_000 });
  const streams = useListStreamsQuery(undefined, { pollingInterval: 2000, skipPollingIfUnfocused: true, refetchOnMountOrArgChange: true });
  const aircraft = devices.data?.filter((d) => d.kind === "aircraft") ?? [];
  const error = devices.error ?? streams.error;
  const mbps = (streams.data ?? []).reduce((sum, s) => sum + QUALITIES[s.quality].mbps, 0);

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h5" component="h1">ภาพสด</Typography>
        <Typography variant="body2" color="text.secondary">
          ขาเข้าจากสนามรวมประมาณ {mbps.toFixed(1)} Mbps{!canControl && " · operator เท่านั้นที่เปิดปิดหรือปรับคุณภาพได้"}
        </Typography>
      </div>
      {error && (
        <Alert severity="error" action={<Button onClick={() => { void devices.refetch(); void streams.refetch(); }}>ลองใหม่</Button>}>
          {errorMessage(error)}
        </Alert>
      )}
      {!devices.data || !streams.data ? (
        !error && <Box sx={{ textAlign: "center", py: 6 }}><CircularProgress /></Box>
      ) : aircraft.length === 0 ? (
        <Paper elevation={0} sx={{ borderRadius: 2 }}>
          <Typography color="text.secondary" sx={{ textAlign: "center", py: 8 }}>ยังไม่มีโดรนที่อนุมัติแล้ว</Typography>
        </Paper>
      ) : (
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 440px), 1fr))" }}>
          {aircraft.map((d) => (
            <VideoTile key={d.sn} device={d} canControl={canControl} stream={streams.data!.find((s) => s.aircraft_sn === d.sn)} />
          ))}
        </Box>
      )}
    </Stack>
  );
}
