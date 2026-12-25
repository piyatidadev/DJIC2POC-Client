import type { ControlSession } from "@/features/control/control";

/** Live status of one device, as c2-server sends it (telemetry domain.Live). */
export interface Live {
  sn: string;
  kind: "aircraft" | "rc";
  gateway_sn: string;
  ts: string; // server receive time
  online: boolean;
  lat?: number;
  lng?: number;
  height?: number; // ellipsoid (m)
  elevation?: number; // above takeoff (m)
  h_speed?: number; // m/s
  v_speed?: number;
  heading?: number; // degrees, 0 = north
  battery?: number; // %
  mode_code?: number;
  gps_count?: number;
  home_distance?: number;
  airborne: boolean;
  flight_id?: string;
}

/** Server → browser WebSocket messages (GET /api/v1/ws). */
export type LiveMessage =
  | { type: "snapshot"; items: Live[]; controls?: ControlSession[] }
  | { type: "live"; sn: string; data: Live }
  | { type: "offline"; sn: string }
  | { type: "control"; sn: string; control: ControlSession };

/** Aircraft mode_code → Thai label (DJI Cloud API). */
export const modeLabel: Record<number, string> = {
  0: "จอด",
  1: "เตรียมขึ้นบิน",
  2: "พร้อมขึ้นบิน",
  3: "บินด้วยมือ",
  4: "กำลังขึ้นบิน",
  5: "บินตามเส้นทาง",
  6: "ถ่ายพาโนรามา",
  7: "ติดตามเป้าหมาย",
  8: "หลบ ADS-B",
  9: "กำลังบินกลับ",
  10: "กำลังลงจอด",
  11: "ลงจอดบังคับ",
  12: "ลงจอดสามใบพัด",
  13: "อัปเกรด",
  14: "ไม่เชื่อมต่อ",
  15: "APAS",
  16: "Virtual stick",
  17: "ควบคุมสด",
};
