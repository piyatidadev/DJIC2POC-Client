"use client";

import { Paper, Typography } from "@mui/material";
import { useAppSelector } from "@/store/store";

// Placeholder until the map, telemetry and control panels land (sprint 1–3).
export default function LivePage() {
  const user = useAppSelector((s) => s.auth.user);
  return (
    <Paper sx={{ p: 3 }} elevation={0}>
      <Typography variant="h6" gutterBottom>ปฏิบัติการ</Typography>
      <Typography color="text.secondary">
        สวัสดี {user?.display_name} · แผนที่สด รายชื่อโดรน และแผงควบคุมจะมาใน sprint ถัดไป
      </Typography>
    </Paper>
  );
}
