import { describe, expect, it } from "vitest";
import { ago, capabilitiesUpTo, countdown, deviceActions, isLoopback, lastSeen, newlyPending, pendingNotice } from "./rules";

describe("fleet rules", () => {
  it("never offers more than the model can do", () => {
    expect(capabilitiesUpTo("view")).toEqual(["view"]);
    expect(capabilitiesUpTo("payload")).toEqual(["view", "payload"]);
    expect(capabilitiesUpTo("fly")).toEqual(["view", "payload", "fly"]);
  });

  it("offers only the actions the server allows in each status", () => {
    expect(deviceActions({ kind: "rc", status: "pending" })).toEqual(["review"]);
    expect(deviceActions({ kind: "aircraft", status: "active" })).toEqual(["edit", "suspend"]);
    expect(deviceActions({ kind: "rc", status: "disabled" })).toEqual(["enable"]);
    expect(deviceActions({ kind: "aircraft", status: "rejected" })).toEqual(["review"]);
    expect(deviceActions({ kind: "rc", status: "rejected" })).toEqual([]);
  });

  it("takes the newest of osd and update_topo", () => {
    const old = "2026-12-22T03:00:00Z";
    const recent = "2026-12-22T03:05:00Z";
    expect(lastSeen({ last_seen_at: old }, { ts: recent })).toBe(Date.parse(recent));
    expect(lastSeen({ last_seen_at: recent }, undefined)).toBe(Date.parse(recent));
    expect(lastSeen({ last_seen_at: null }, undefined)).toBeNull();
  });

  it("formats times", () => {
    expect(ago(null, 0)).toBe("ยังไม่เคย");
    expect(ago(5_000, 0)).toBe("ตอนนี้"); // server clock ahead of the browser
    expect(ago(0, 45_000)).toBe("45 วินาทีที่แล้ว");
    expect(ago(0, 7_200_000)).toBe("2 ชั่วโมงที่แล้ว");
    expect(countdown(900_000)).toBe("15:00");
    expect(countdown(61_000)).toBe("1:01");
    expect(countdown(-5)).toBe("0:00");
  });

  it("recognises addresses a controller cannot reach", () => {
    expect(isLoopback("localhost")).toBe(true);
    expect(isLoopback("127.0.0.1")).toBe(true);
    expect(isLoopback("192.168.1.20")).toBe(false);
    expect(isLoopback("c2-poc.example.local")).toBe(false);
  });

  it("announces only devices that appeared after the first list", () => {
    const rc = { sn: "RC0001", kind: "rc" as const };
    const ac = { sn: "AC0001", kind: "aircraft" as const };
    expect(newlyPending(null, [rc])).toEqual([]);
    expect(newlyPending(new Set(["RC0001"]), [rc, ac])).toEqual([ac]);
    expect(newlyPending(new Set(["RC0001"]), [rc])).toEqual([]);
    expect(newlyPending(new Set(), [rc])).toEqual([rc]); // asked again after a reject
    expect(pendingNotice([rc])).toBe("รีโมตใหม่รออนุมัติ: RC0001");
    expect(pendingNotice([ac])).toBe("โดรนใหม่รออนุมัติ: AC0001");
    expect(pendingNotice([rc, ac])).toBe("มีอุปกรณ์ใหม่รออนุมัติ 2 เครื่อง");
  });
});
