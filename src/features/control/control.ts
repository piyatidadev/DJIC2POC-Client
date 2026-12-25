/** Where to fly, as the server takes it (control.Target). */
export interface Target {
  lat: number;
  lng: number;
  height_agl: number; // m above the takeoff point
  max_speed: number; // m/s
}

/** The flight to a point under way, or the last one (control.Task). */
export interface Task extends Target {
  id: string;
  kind: "flyto" | "takeoff";
  status: string; // sent, timeout, or DJI's status
  remaining_distance?: number; // m
  remaining_time?: number; // s
}

/** Who has, or asks for, flight control of an aircraft (control.Session). */
export interface ControlSession {
  id: string;
  aircraft_sn: string;
  rc_sn: string;
  holder: string; // username
  state: "requested" | "authorized" | "ended";
  started_at: string;
  end_reason?: string;
  task?: Task;
}

/** POST /control/sessions/{id}/check (control.Plan). */
export interface Plan {
  ok: boolean;
  method: "fly_to_point" | "takeoff_to_point";
  checks: { ok: boolean; text: string }[];
  takeoff_ellipsoid: number;
  target_ellipsoid: number;
}

/** Outcome of a command; "timeout" = the controller did not answer, so it may still have been done. */
export interface CommandResult {
  tid: string;
  method: string;
  status: "ok" | "timeout";
}

export const HEIGHT = { min: 20, max: 120 };
export const SPEED = { min: 1, max: 12 };

const FINISHED = new Set(["wayline_ok", "wayline_cancel", "wayline_failed", "task_finish"]);

/** The flight to a point that has not ended yet. */
export const activeTask = (s: ControlSession | undefined): Task | undefined =>
  s?.task && !FINISHED.has(s.task.status) ? s.task : undefined;

/** May this user send the aircraft somewhere now? */
export const canCommand = (s: ControlSession | undefined, username: string | undefined): s is ControlSession =>
  s?.state === "authorized" && s.holder === username;

const END_REASONS: Record<string, string> = {
  released: "คืนสิทธิ์ให้นักบินแล้ว",
  released_by_admin: "ผู้ดูแลคืนสิทธิ์ให้นักบินแล้ว",
  pilot_denied: "นักบินไม่อนุญาต",
  pilot_timeout: "นักบินไม่ตอบภายใน 60 วินาที",
  pilot_revoked: "นักบินดึงสิทธิ์คืน ควบคุมจากเว็บไม่ได้แล้ว",
  link_lost: "ขาดการเชื่อมต่อเกิน 5 นาที สิทธิ์ควบคุมสิ้นสุด",
  server_restart: "server เริ่มใหม่ระหว่างรอนักบิน ขอสิทธิ์อีกครั้ง",
  controller_no_reply: "รีโมตไม่รับคำขอสิทธิ์",
  drc_failed: "นักบินอนุญาตแล้ว แต่เปิดช่องควบคุมกับรีโมตไม่ได้",
  access_revoked: "สิทธิ์ของผู้ใช้หรืออุปกรณ์เปลี่ยน สิทธิ์ควบคุมสิ้นสุด",
};

export const endText = (reason: string | undefined) => END_REASONS[reason ?? ""] ?? `สิทธิ์ควบคุมสิ้นสุด (${reason ?? "ไม่ทราบสาเหตุ"})`;

const TASK_ENDS: Record<string, string> = {
  wayline_ok: "ถึงจุดหมายแล้ว",
  task_finish: "ถึงจุดหมายแล้ว",
  wayline_cancel: "ยกเลิกการบินไปจุดแล้ว",
  wayline_failed: "บินไปจุดไม่สำเร็จ ให้นักบินตรวจโดรน",
};

export function taskText(t: Task): string {
  if (TASK_ENDS[t.status]) return TASK_ENDS[t.status];
  if (t.status === "timeout") return "ไม่ทราบผล: รีโมตไม่ตอบ โดรนอาจบินอยู่ ดูจากแผนที่และภาพสด";
  if (t.remaining_distance == null) return "กำลังส่งคำสั่ง…";
  const time = t.remaining_time == null ? "" : ` · ราว ${Math.round(t.remaining_time)} วินาที`;
  return `เหลือ ${Math.round(t.remaining_distance)} ม.${time}`;
}
