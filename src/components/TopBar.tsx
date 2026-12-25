"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Button, Menu, MenuItem } from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useLogoutMutation } from "@/features/auth/authApi";
import { roleLabel } from "@/features/auth/types";
import { useListDevicesQuery } from "@/features/fleet/fleetApi";
import { useLive } from "@/features/live/LiveProvider";
import { useAppSelector } from "@/store/store";
import { C2 } from "@/theme/theme";

/** Connection, live messages per second and the clock; ticks once a second. */
function Status() {
  const { live, conn } = useLive();
  const { data: devices } = useListDevicesQuery();
  const [now, setNow] = useState<{ time: string; rate: number } | null>(null);
  const last = useRef(live.received);

  useEffect(() => {
    const i = setInterval(() => {
      setNow({ time: new Date().toLocaleTimeString("en-GB"), rate: live.received - last.current });
      last.current = live.received;
    }, 1000);
    return () => clearInterval(i);
  }, [live]);

  const open = conn === "open";
  const holders = live.allControls().filter((c) => c.state === "authorized")
    .map((c) => `${c.holder} → ${devices?.find((d) => d.sn === c.aircraft_sn)?.callsign || c.aircraft_sn}`);
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", columnGap: 1.75, fontSize: 14, color: "text.secondary", fontVariantNumeric: "tabular-nums", "& b": { fontWeight: 500 } }}>
      <span role="status">ข้อมูลสด <Box component="b" sx={{ color: open ? C2.ok : C2.warn }}>{open ? "เชื่อมต่อ" : "กำลังเชื่อมต่อ…"}</Box></span>
      <span>osd/วิ <Box component="b" sx={{ color: C2.ok }}>{now?.rate ?? 0}</Box></span>
      <span>ผู้คุม: <Box component="b" sx={{ color: "text.primary" }}>{holders.join(", ") || "ไม่มี"}</Box></span>
      <span>{now?.time}</span>
    </Box>
  );
}

export default function TopBar() {
  const user = useAppSelector((s) => s.auth.user);
  const router = useRouter();
  const [logout, { isLoading }] = useLogoutMutation();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const onLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <Box component="header" sx={{
      flexShrink: 0, display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 1.5, rowGap: 0.5,
      px: 1.75, py: 0.75, bgcolor: C2.bg, borderBottom: `1px solid ${C2.line}`,
    }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, fontSize: 17, fontWeight: 600, whiteSpace: "nowrap" }}>
        <Box aria-hidden sx={{ width: 28, height: 28, borderRadius: 0.75, bgcolor: C2.accent, display: "grid", placeItems: "center" }}>
          <Box sx={{ width: 13, height: 13, borderRadius: "50%", border: `2px solid ${C2.bg}` }} />
        </Box>
        DJI C2 POC
      </Box>
      <Box sx={{ fontSize: 14, color: "text.secondary", flex: 1, whiteSpace: "nowrap" }}>พื้นที่ทดสอบ ws-poc</Box>
      <Status />
      {user && (
        <>
          <Button size="small" variant="outlined" color="inherit" endIcon={<ExpandMoreIcon />} aria-haspopup="menu"
            aria-expanded={!!anchor} onClick={(e) => setAnchor(e.currentTarget)} sx={{ bgcolor: C2.panel, borderColor: C2.line }}>
            {user.username} · {roleLabel[user.role]}
          </Button>
          <Menu open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}>
            <MenuItem disabled={isLoading} onClick={onLogout}>ออกจากระบบ</MenuItem>
          </Menu>
        </>
      )}
    </Box>
  );
}
