"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AppBar,
  Badge,
  Box,
  Button,
  Chip,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";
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

const WIDTH = 220;

// Screens from the design doc. Only those with `ready` are built so far.
const NAV: { href: string; label: string; icon: ReactNode; min: Role; ready?: boolean }[] = [
  { href: "/live", label: "ปฏิบัติการ", icon: <MapIcon />, min: "viewer", ready: true },
  { href: "/fleet", label: "Fleet", icon: <FlightIcon />, min: "viewer", ready: true },
  { href: "/media", label: "รูปภาพ", icon: <PhotoLibraryIcon />, min: "viewer", ready: true },
  { href: "/video", label: "ภาพสด", icon: <VideocamIcon />, min: "viewer" },
  { href: "/flights", label: "เที่ยวบิน", icon: <TimelineIcon />, min: "viewer", ready: true },
  { href: "/alerts", label: "แจ้งเตือน", icon: <WarningAmberIcon />, min: "viewer" },
  { href: "/zones", label: "เขตบิน", icon: <PolylineIcon />, min: "admin", ready: true },
  { href: "/audit", label: "Audit", icon: <FactCheckIcon />, min: "admin", ready: true },
  { href: "/settings/users", label: "ผู้ใช้", icon: <SettingsIcon />, min: "admin", ready: true },
];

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
    <Box sx={{ display: "flex", minHeight: "100vh" }}>
      <AppBar position="fixed" elevation={0} sx={{ zIndex: (t) => t.zIndex.drawer + 1, borderBottom: 1, borderColor: "divider" }}>
        <Toolbar variant="dense" sx={{ gap: 2 }}>
          <Typography fontWeight={600}>
            DJI C2 <Box component="span" sx={{ color: C2.accent }}>POC</Box>
          </Typography>
          <Box sx={{ flex: 1 }} />
          {user && (
            <>
              <Typography variant="body2">{user.display_name}</Typography>
              <Chip size="small" label={roleLabel[user.role]} color={user.role === "admin" ? "primary" : "default"} />
            </>
          )}
          <Button size="small" color="inherit" startIcon={<LogoutIcon />} onClick={onLogout} disabled={isLoading}>
            ออกจากระบบ
          </Button>
        </Toolbar>
      </AppBar>
      <Drawer variant="permanent" sx={{ width: WIDTH, [`& .MuiDrawer-paper`]: { width: WIDTH, boxSizing: "border-box" } }}>
        <Toolbar variant="dense" />
        <List dense>
          {NAV.map((n) => {
            const allowed = roleAtLeast(user?.role, n.min);
            const why = !n.ready ? "ยังไม่ได้ทำ (sprint ถัดไป)" : !allowed ? `ต้องเป็น ${roleLabel[n.min]}` : "";
            const item = (
              <ListItemButton
                component={Link}
                href={n.href}
                selected={path.startsWith(n.href)}
                disabled={!n.ready || !allowed}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>{n.icon}</ListItemIcon>
                <ListItemText primary={n.label} />
                {n.href === "/fleet" && !!pending?.length && (
                  <Tooltip title={`รออนุมัติ ${pending.length} เครื่อง`} placement="right">
                    <Badge badgeContent={pending.length} color="warning" sx={{ mr: 1.5 }} aria-label={`รออนุมัติ ${pending.length} เครื่อง`} />
                  </Tooltip>
                )}
              </ListItemButton>
            );
            // Disabled items say why instead of disappearing (doc: UI แบบ C2).
            return why ? (
              <Tooltip key={n.href} title={why} placement="right">
                <span>{item}</span>
              </Tooltip>
            ) : (
              <Box key={n.href}>{item}</Box>
            );
          })}
        </List>
      </Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: 3 }}>
        <Toolbar variant="dense" />
        {children}
      </Box>
      <PendingNotice pending={pending} />
    </Box>
  );
}
