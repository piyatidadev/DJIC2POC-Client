/**
 * Calls of the Pilot H5 page to c2-server's /pilot-api/v1. These do not use
 * the console's RTK Query base: the controller has no user session, only the
 * pairing code and, after bind, its X-Auth-Token.
 */

export interface PlatformInfo {
  app_id: string;
  app_key: string;
  license: string;
  platform_name: string;
  workspace_name: string;
  configured: boolean;
}

export type DeviceStatus = "pending" | "active" | "rejected" | "disabled";

export interface BindResult {
  workspace_id: string;
  token: string;
  expires_at: string;
  api_host: string;
  mqtt: { host: string; username: string; password: string };
  device: { sn: string; status: DeviceStatus };
}

export interface PilotSession {
  rc_sn: string;
  workspace_id: string;
  status: DeviceStatus;
}

export class PilotApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/pilot-api/v1${path}`, { ...init, cache: "no-store" });
  } catch {
    throw new PilotApiError(0, "network", "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบเครือข่ายของรีโมต");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (body as { error?: { code?: string; message?: string } } | null)?.error;
    throw new PilotApiError(res.status, e?.code ?? `http_${res.status}`, e?.message ?? `เกิดข้อผิดพลาด (HTTP ${res.status})`);
  }
  return body as T;
}

export const getPlatform = () => request<PlatformInfo>("/platform");

export const bind = (code: string, rcSN: string, aircraftSN: string) =>
  request<BindResult>("/bind", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, rc_sn: rcSN, aircraft_sn: aircraftSN }),
  });

export const getSession = (token: string) =>
  request<PilotSession>("/session", { headers: { "X-Auth-Token": token } });

/** What the page keeps between openings (the MQTT password is never stored). */
export interface SavedBinding {
  token: string;
  expires_at: string;
  rc_sn: string;
}

const KEY = "c2.pilot.binding";

export function loadBinding(rcSN: string, now = Date.now()): SavedBinding | null {
  try {
    const b = JSON.parse(localStorage.getItem(KEY) ?? "null") as SavedBinding | null;
    if (!b || b.rc_sn !== rcSN || Date.parse(b.expires_at) <= now) return null;
    return b;
  } catch {
    return null;
  }
}

export function saveBinding(b: SavedBinding | null) {
  if (b) localStorage.setItem(KEY, JSON.stringify(b));
  else localStorage.removeItem(KEY);
}
