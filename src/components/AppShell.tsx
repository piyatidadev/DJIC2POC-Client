"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Avatar, Badge, Box, ButtonBase, Tooltip, Typography } from "@mui/material";
import MapIcon from "@mui/icons-material/Map";
import FlightIcon from "@mui/icons-material/Flight";
import PhotoLibraryIcon from "@mui/icons-material/PhotoLibrary";
import VideocamIcon from "@mui/icons-material/Videocam";
import TimelineIcon from "@mui/icons-material/Timeline";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import PolylineIcon from "@mui/icons-material/Polyline";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import SettingsIcon from "@mui/icons-material/Settings";
import LogoutIcon from "@mui/icons-material/Logout";
import { useLogoutMutation } from "@/features/auth/authApi";
import { roleAtLeast, roleLabel, type Role } from "@/features/auth/types";
import PendingNotice, { usePendingDevices } from "@/features/fleet/PendingNotice";
import { useAppSelector } from "@/store/store";
import { C2 } from "@/theme/theme";

const WIDTH = 88;
// Map and list screens use the whole area; the others get a page margin.
const EDGE_TO_EDGE = ["/live", "/flights", "/media", "/zones"];

// Screens from the design doc. Only those with `ready` are built so far.
const NAV: { href: string; label: string; icon: ReactNode; min: Role; ready?: boolean }[] = [
  { href: "/live", label: "ปฏิบัติการ", icon: <MapIcon />, min: "viewer", ready: true },
  { href: "/fleet", label: "อุปกรณ์", icon: <FlightIcon />, min: "viewer", ready: true },
  { href: "/media", label: "รูปภาพ", icon: <PhotoLibraryIcon />, min: "viewer", ready: true },
  { href: "/video", label: "ภาพสด", icon: <VideocamIcon />, min: "viewer", ready: true },
  { href: "/flights", label: "เที่ยวบิน", icon: <TimelineIcon />, min: "viewer", ready: true },
  { href: "/alerts", label: "แจ้งเตือน", icon: <WarningAmberIcon />, min: "viewer", ready: true },
  { href: "/zones", label: "เขตบิน", icon: <PolylineIcon />, min: "admin", ready: true },
  { href: "/audit", label: "Audit", icon: <FactCheckIcon />, min: "admin", ready: true },
  { href: "/settings/users", label: "ผู้ใช้", icon: <SettingsIcon />, min: "admin", ready: true },
];

const railItem = (selected: boolean) => ({
  width: 72, height: 58, flexShrink: 0, borderRadius: 1.25, display: "flex", flexDirection: "column", gap: 0.25,
  fontFamily: "inherit", fontSize: 12, fontWeight: 500, lineHeight: 1.5,
  color: selected ? "#5FD8F0" : "text.secondary",
  bgcolor: selected ? "#0E3A57" : "transparent",
  "&:hover": { bgcolor: selected ? "#0E3A57" : C2.panel, color: selected ? "#5FD8F0" : "text.primary" },
  "&.Mui-focusVisible": { outline: `2px solid ${C2.accent}`, outlineOffset: -2 },
  "&.Mui-disabled": { opacity: 0.5 },
});

export default function AppShell({ children }: { children: ReactNode }) {
  const user = useAppSelector((s) => s.auth.user);
  const path = usePathname();
  const router = useRouter();
  const [logout, { isLoading }] = useLogoutMutation();
  const pending = usePendingDevices();

  const onLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, minHeight: "100vh" }}>
      <Box
        component="nav"
        aria-label="เมนูหลัก"
        sx={{
          position: "sticky", top: 0, zIndex: "appBar", flexShrink: 0, boxSizing: "border-box",
          width: { md: WIDTH }, height: { md: "100vh" }, p: 1, gap: 0.5, bgcolor: C2.bg,
          display: "flex", flexDirection: { xs: "row", md: "column" }, alignItems: "center", overflow: "auto",
          scrollbarWidth: "none",
        }}
      >
        <Box sx={{ width: 72, py: 0.75, flexShrink: 0, textAlign: "center", lineHeight: 1.15 }}>
          <Box sx={{ fontSize: 19, fontWeight: 600 }}>C2</Box>
          <Box sx={{ fontSize: 11, fontWeight: 500, color: C2.accent }}>DJI POC</Box>
        </Box>
        {NAV.map((n) => {
          const allowed = roleAtLeast(user?.role, n.min);
          const why = !n.ready ? "ยังไม่ได้ทำ (sprint ถัดไป)" : !allowed ? `ต้องเป็น ${roleLabel[n.min]}` : "";
          const selected = path.startsWith(n.href);
          const waiting = n.href === "/fleet" ? (pending?.length ?? 0) : 0;
          const item = (
            <ButtonBase
              component={Link}
              href={n.href}
              disabled={!n.ready || !allowed}
              aria-current={selected ? "page" : undefined}
              sx={railItem(selected)}
            >
              <Badge badgeContent={waiting} color="warning" aria-label={waiting ? `รออนุมัติ ${waiting} เครื่อง` : undefined}>
                {n.icon}
              </Badge>
              {n.label}
            </ButtonBase>
          );
          const tip = why || (waiting ? `รออนุมัติ ${waiting} เครื่อง` : "");
          // Disabled items say why instead of disappearing (doc: UI แบบ C2).
          return (
            <Tooltip key={n.href} title={tip} placement="right">
              <Box component="span" sx={{ flexShrink: 0 }}>{item}</Box>
            </Tooltip>
          );
        })}
        <Box sx={{ flex: 1 }} />
        {user && (
          <Tooltip title={`${user.display_name} · ${roleLabel[user.role]}`} placement="right">
            <Box sx={{ width: 72, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 0.25 }}>
              <Avatar aria-hidden sx={{ width: 28, height: 28, fontSize: 14, fontWeight: 600, bgcolor: C2.raised, color: "text.primary" }}>
                {user.display_name.charAt(0)}
              </Avatar>
              <Typography noWrap sx={{ maxWidth: "100%", fontSize: 12 }}>{user.display_name}</Typography>
              <Typography noWrap sx={{ maxWidth: "100%", fontSize: 11, color: "text.secondary" }}>{roleLabel[user.role]}</Typography>
            </Box>
          </Tooltip>
        )}
        <ButtonBase onClick={onLogout} disabled={isLoading} sx={railItem(false)}>
          <LogoutIcon />
          ออกจากระบบ
        </ButtonBase>
      </Box>
      <Box component="main" sx={{ flex: 1, minWidth: 0, bgcolor: C2.work, p: EDGE_TO_EDGE.some((h) => path.startsWith(h)) ? 0 : { xs: 2, md: 4 } }}>
        {children}
      </Box>
      <PendingNotice pending={pending} />
    </Box>
  );
}
