import { presetRange } from "@/features/media/query";
import type { ZonePolygon } from "@/features/zones/zones";

/** GET /api/v1/audit item (audit.Row). */
export interface AuditEntry {
  id: number;
  ts: string;
  username: string | null; // null = the system or a remote controller
  action: string;
  target: string | null;
  detail: Record<string, unknown>;
  ip: string | null;
}

export type AuditType = "" | "auth" | "user" | "fleet" | "alert" | "zone" | "live" | "control" | "denied";

export interface AuditFilter {
  type: AuditType;
  user: string;
  from: string | null;
  to: string | null;
}

export const emptyAuditFilter: AuditFilter = { type: "", user: "", ...presetRange("all") };

/** Query parameters for GET /audit; empty filters are left out. */
export function auditParams(f: AuditFilter, cursor: string | null): Record<string, string> {
  return {
    ...(f.type && { type: f.type }),
    ...(f.user && { user: f.user }),
    ...(f.from && { from: f.from }),
    ...(f.to && { to: f.to }),
    ...(cursor && { cursor }),
  };
}

type Tone = "default" | "success" | "warning" | "error";

// Mirrors the Action constants in the server's audit package.
const ACTIONS: Record<string, { label: string; tone?: Tone }> = {
  "auth.login": { label: "เข้าระบบ" },
  "auth.login_failed": { label: "เข้าระบบไม่สำเร็จ", tone: "error" },
  "auth.login_locked": { label: "เข้าระบบถูกล็อก", tone: "error" },
  "auth.logout": { label: "ออกจากระบบ" },
  "auth.refresh_reuse": { label: "ใช้ token ซ้ำ", tone: "error" },
  "user.create": { label: "เพิ่มผู้ใช้", tone: "success" },
  "user.update": { label: "แก้ไขผู้ใช้" },
  "user.bootstrap_admin": { label: "สร้างผู้ดูแลคนแรก" },
  "fleet.enrollment_create": { label: "ออกรหัสเชื่อมรีโมต" },
  "fleet.enrollment_revoke": { label: "ยกเลิกรหัสเชื่อมรีโมต", tone: "warning" },
  "fleet.bind": { label: "เชื่อมรีโมต", tone: "success" },
  "fleet.bind_failed": { label: "เชื่อมรีโมตไม่สำเร็จ", tone: "error" },
  "fleet.device_discovered": { label: "พบอุปกรณ์ใหม่" },
  "fleet.device_approve": { label: "อนุมัติอุปกรณ์", tone: "success" },
  "fleet.device_reject": { label: "ปฏิเสธอุปกรณ์", tone: "warning" },
  "fleet.device_suspend": { label: "ระงับอุปกรณ์", tone: "warning" },
  "fleet.device_update": { label: "แก้ไขอุปกรณ์" },
  "alert.ack": { label: "รับทราบแจ้งเตือน" },
  "live.start": { label: "เปิดภาพสด" },
  "live.stop": { label: "ปิดภาพสด" },
  "live.lens": { label: "สลับเลนส์" },
  "control.request": { label: "ขอสิทธิ์ควบคุม" },
  "control.end": { label: "สิ้นสุดการควบคุม" },
  "control.fly": { label: "สั่งบินไปจุด", tone: "warning" },
  "control.command": { label: "ส่งคำสั่งควบคุม" },
  "control.blocked": { label: "คำสั่งบินไม่ผ่านการตรวจ", tone: "error" },
  "zone.create": { label: "เพิ่มเขตบิน", tone: "success" },
  "zone.update": { label: "แก้ไขเขตบิน" },
  "zone.delete": { label: "ลบเขตบิน", tone: "warning" },
};

/** Thai label and chip colour; an action this page does not know shows its code. */
export const actionView = (action: string): { label: string; tone: Tone } => ({
  label: ACTIONS[action]?.label ?? action,
  tone: ACTIONS[action]?.tone ?? "default",
});

/** {"role":{"from":"viewer","to":"admin"},"disabled":true} → "role: viewer → admin · disabled: true" */
export function formatDetail(detail: Record<string, unknown>): string {
  return Object.entries(detail)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => {
      if (k.endsWith("_at")) return `${k}: ${new Date(String(v)).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" })}`;
      if (typeof v !== "object") return `${k}: ${v}`;
      if (k === "geom") return `geom: ${(v as ZonePolygon).coordinates[0].length - 1} จุด`;
      const c = v as { from?: unknown; to?: unknown };
      return `${k}: ${"from" in c && "to" in c ? `${c.from} → ${c.to}` : JSON.stringify(v)}`;
    })
    .join(" · ");
}
