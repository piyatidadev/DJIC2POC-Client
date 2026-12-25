"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge, Box, ButtonBase, SvgIcon, Tooltip } from "@mui/material";
import { useHasUnackedAlertsQuery } from "@/features/alerts/alertsApi";
import { roleAtLeast, roleLabel, type Role } from "@/features/auth/types";
import PendingNotice, { usePendingDevices } from "@/features/fleet/PendingNotice";
import { useAppSelector } from "@/store/store";
import { C2 } from "@/theme/theme";
import TopBar from "./TopBar";

const WIDTH = 88;
// Map and list screens use the whole area; the others get a page margin.
const EDGE_TO_EDGE = ["/live", "/flights", "/media", "/zones"];

/** Outline icons of the design doc's menu. */
const icon = (paths: ReactNode) => (
  <SvgIcon sx={{ fill: "none", stroke: "currentColor", strokeWidth: 1.7 }}>{paths}</SvgIcon>
);

// Screens from the design doc.
const NAV: { href: string; label: string; icon: ReactNode; min: Role; newTab?: boolean }[] = [
  { href: "/live", label: "ปฏิบัติการ", min: "viewer", icon: icon(<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15" />) },
  { href: "/fleet", label: "Fleet", min: "viewer", icon: icon(<><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 10h18M8 15h4" /></>) },
  { href: "/media", label: "รูปภาพ", min: "viewer", icon: icon(<><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-8 8" /></>) },
  { href: "/video", label: "ภาพสด", min: "viewer", icon: icon(<><rect x="2" y="6" width="14" height="12" rx="2" /><path d="M16 10l6-3v10l-6-3z" /></>) },
  { href: "/flights", label: "เที่ยวบิน", min: "viewer", icon: icon(<path d="M3 17l6-6 4 4 8-8M14 7h7v7" />) },
  { href: "/alerts", label: "แจ้งเตือน", min: "viewer", icon: icon(<path d="M12 3l10 18H2zM12 10v5M12 18v.5" />) },
  { href: "/zones", label: "เขตบิน", min: "admin", icon: icon(<path d="M4 6l7-3 9 4-2 12-10 2zM9 10l5 4M14 10l-5 4" />) },
  { href: "/audit", label: "Audit", min: "admin", icon: icon(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>) },
  // The page for DJI Pilot 2: it has no menu to come back with.
  { href: "/pilot", label: "หน้า Pilot", min: "viewer", newTab: true, icon: icon(<><rect x="4" y="7" width="16" height="10" rx="3" /><circle cx="8" cy="12" r="1.5" /><circle cx="16" cy="12" r="1.5" /></>) },
  { href: "/settings/users", label: "ตั้งค่า", min: "admin", icon: icon(<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>) },
];

const railItem = (selected: boolean) => ({
  width: 72, height: 58, flexShrink: 0, borderRadius: 1.25, display: "flex", flexDirection: "column", gap: 0.25,
  fontFamily: "inherit", fontSize: 12, fontWeight: 500, lineHeight: 1.5,
  color: selected ? "#5FD8F0" : "text.secondary",
  bgcolor: selected ? "#0E3A57" : "transparent",
  "&:hover": { bgcolor: selected ? "#0E3A57" : C2.raised, color: selected ? "#5FD8F0" : "text.primary" },
  "&.Mui-focusVisible": { outline: `2px solid ${C2.accent}`, outlineOffset: -2 },
  "&.Mui-disabled": { opacity: 0.5 },
});

export default function AppShell({ children }: { children: ReactNode }) {
  const user = useAppSelector((s) => s.auth.user);
  const path = usePathname();
  const pending = usePendingDevices();
  const { data: unacked = false } = useHasUnackedAlertsQuery(undefined, { pollingInterval: 5000, skipPollingIfUnfocused: true });

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh", height: { md: "100vh" } }}>
      <TopBar />
      <Box sx={{ flex: 1, minHeight: 0, display: "flex", flexDirection: { xs: "column", md: "row" } }}>
        <Box
          component="nav"
          aria-label="เมนูหลัก"
          sx={{
            position: "sticky", top: 0, zIndex: "appBar", flexShrink: 0, boxSizing: "border-box",
            width: { md: WIDTH }, p: 1, gap: 0.5, bgcolor: C2.panel, borderRight: { md: `1px solid ${C2.line}` },
            display: "flex", flexDirection: { xs: "row", md: "column" }, alignItems: "center", overflow: "auto",
            scrollbarWidth: "none",
          }}
        >
          {NAV.map((n) => {
            const allowed = roleAtLeast(user?.role, n.min);
            const why = !allowed ? `ต้องเป็น ${roleLabel[n.min]}` : "";
            const selected = path.startsWith(n.href);
            const waiting = n.href === "/fleet" ? (pending?.length ?? 0) : 0;
            const alerting = n.href === "/alerts" && unacked;
            const notice = waiting ? `รออนุมัติ ${waiting} เครื่อง` : alerting ? "มีแจ้งเตือนรอรับทราบ" : "";
            const item = (
              <ButtonBase
                component={Link}
                href={n.href}
                target={n.newTab ? "_blank" : undefined}
                disabled={!allowed}
                aria-current={selected ? "page" : undefined}
                sx={railItem(selected)}
              >
                <Badge badgeContent={alerting ? 1 : waiting} variant={alerting ? "dot" : "standard"} color={alerting ? "error" : "warning"} aria-label={notice || undefined}>
                  {n.icon}
                </Badge>
                {n.label}
              </ButtonBase>
            );
            const tip = why || notice;
            // Disabled items say why instead of disappearing (doc: UI แบบ C2).
            return (
              <Tooltip key={n.href} title={tip} placement="right">
                <Box component="span" sx={{ flexShrink: 0 }}>{item}</Box>
              </Tooltip>
            );
          })}
        </Box>
        <Box component="main" sx={{ flex: 1, minWidth: 0, overflow: { md: "auto" }, bgcolor: C2.work, p: EDGE_TO_EDGE.some((h) => path.startsWith(h)) ? 0 : { xs: 2, md: 4 } }}>
          {children}
        </Box>
      </Box>
      <PendingNotice pending={pending} />
    </Box>
  );
}
