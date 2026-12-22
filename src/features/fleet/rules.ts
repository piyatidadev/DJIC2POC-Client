import type { Live } from "@/features/live/types";
import type { Capability, Device, DeviceStatus } from "./fleetApi";

export const statusLabel: Record<DeviceStatus, string> = {
  pending: "รออนุมัติ",
  active: "ใช้งาน",
  disabled: "ระงับ",
  rejected: "ปฏิเสธ",
};

export const capabilityLabel: Record<Capability, string> = {
  view: "ดูอย่างเดียว",
  payload: "คุมกล้องได้",
  fly: "สั่งบินได้",
};

const CAPS: Capability[] = ["view", "payload", "fly"];

/** Capabilities an admin may give, lowest first (the server checks it again). */
export const capabilitiesUpTo = (max: Capability): Capability[] => CAPS.slice(0, CAPS.indexOf(max) + 1);

export type DeviceAction = "review" | "edit" | "suspend" | "enable";

/** Admin buttons per status, matching the transitions c2-server allows. */
export function deviceActions(d: Pick<Device, "kind" | "status">): DeviceAction[] {
  switch (d.status) {
    case "pending":
      return ["review"];
    case "active":
      return ["edit", "suspend"];
    case "disabled":
      return ["enable"];
    case "rejected":
      // A rejected controller has lost its MQTT user, so approving it would
      // not bring it back: it needs a new pairing code.
      return d.kind === "aircraft" ? ["review"] : [];
  }
}

/** Newest sign of life: osd (live status) or update_topo. */
export function lastSeen(d: Pick<Device, "last_seen_at">, live: Pick<Live, "ts"> | undefined): number | null {
  const ts = [d.last_seen_at, live?.ts].flatMap((t) => (t ? [Date.parse(t)] : []));
  return ts.length ? Math.max(...ts) : null;
}

export function ago(at: number | null, now: number): string {
  if (at == null) return "ยังไม่เคย";
  const s = Math.max(0, Math.floor((now - at) / 1000));
  if (s < 10) return "ตอนนี้";
  if (s < 60) return `${s} วินาทีที่แล้ว`;
  if (s < 3600) return `${Math.floor(s / 60)} นาทีที่แล้ว`;
  if (s < 86_400) return `${Math.floor(s / 3600)} ชั่วโมงที่แล้ว`;
  return new Date(at).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });
}

/** Remaining time as m:ss. */
export function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A controller cannot open a link that points at the admin's own PC. */
export const isLoopback = (host: string) => /^(localhost|127(\.\d+){3}|\[::1\]|.*\.localhost)$/i.test(host);

/**
 * Pending devices that were not in the previous list. The first list
 * (known = null) counts as already seen: the menu badge shows those.
 */
export function newlyPending<T extends Pick<Device, "sn">>(known: ReadonlySet<string> | null, pending: T[]): T[] {
  return known ? pending.filter((d) => !known.has(d.sn)) : [];
}

export function pendingNotice(fresh: Pick<Device, "sn" | "kind">[]): string {
  if (fresh.length > 1) return `มีอุปกรณ์ใหม่รออนุมัติ ${fresh.length} เครื่อง`;
  const [d] = fresh;
  return d ? `${d.kind === "aircraft" ? "โดรน" : "รีโมต"}ใหม่รออนุมัติ: ${d.sn}` : "";
}
