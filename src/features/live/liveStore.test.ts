import { describe, expect, it } from "vitest";
import { canCommand, type ControlSession } from "@/features/control/control";
import { LiveStore, TRAIL_MAX, compass, linkState, stateText } from "./liveStore";
import type { Live } from "./types";

const ac = (p: Partial<Live>): Live => ({
  sn: "AC1", kind: "aircraft", gateway_sn: "RC1", ts: new Date().toISOString(), online: true, airborne: false, ...p,
});

describe("LiveStore", () => {
  it("replaces everything on a snapshot", () => {
    const s = new LiveStore();
    s.apply({ type: "live", sn: "OLD", data: ac({ sn: "OLD" }) });
    const changed: string[][] = [];
    s.subscribe((c) => changed.push(c));
    s.apply({ type: "snapshot", items: [ac({ sn: "AC1" })] });
    expect(s.all().map((l) => l.sn)).toEqual(["AC1"]);
    expect(changed[0]).toContain("OLD");
  });

  it("builds a trail per flight and resets it on landing or a new flight", () => {
    const s = new LiveStore();
    s.apply({ type: "live", sn: "AC1", data: ac({ lat: 1, lng: 1 }) }); // on the ground
    expect(s.trail("AC1")).toEqual([]);
    for (let i = 0; i < 3; i++) {
      s.apply({ type: "live", sn: "AC1", data: ac({ airborne: true, flight_id: "f1", lat: 1, lng: 1 + i }) });
    }
    s.apply({ type: "live", sn: "AC1", data: ac({ airborne: true, flight_id: "f1", lat: 1, lng: 3 }) }); // same point
    expect(s.trail("AC1")).toHaveLength(3);
    s.apply({ type: "live", sn: "AC1", data: ac({ airborne: true, flight_id: "f2", lat: 2, lng: 2 }) });
    expect(s.trail("AC1")).toEqual([[2, 2]]);
    s.apply({ type: "live", sn: "AC1", data: ac({ airborne: false, lat: 2, lng: 2 }) });
    expect(s.trail("AC1")).toEqual([]);
  });

  it("caps the trail", () => {
    const s = new LiveStore();
    for (let i = 0; i < TRAIL_MAX + 10; i++) {
      s.apply({ type: "live", sn: "AC1", data: ac({ airborne: true, flight_id: "f", lat: 0, lng: i / 1000 }) });
    }
    expect(s.trail("AC1")).toHaveLength(TRAIL_MAX);
    expect(s.trail("AC1")[0][0]).toBeCloseTo(10 / 1000);
  });

  it("remembers the takeoff point and fills in the flight so far", () => {
    const s = new LiveStore();
    s.apply({ type: "live", sn: "AC1", data: ac({ lat: 0, lng: 0 }) }); // no GPS fix yet
    expect(s.home("AC1")).toBeUndefined();
    s.apply({ type: "live", sn: "AC1", data: ac({ lat: 1, lng: 1 }) });
    s.apply({ type: "live", sn: "AC1", data: ac({ airborne: true, flight_id: "f1", lat: 5, lng: 5 }) });
    expect(s.home("AC1")).toEqual([1, 1]);
    s.seedTrail("AC1", "f0", [[9, 9]]); // answer for an older flight: ignored
    s.seedTrail("AC1", "f1", []);
    expect(s.trail("AC1")).toEqual([[5, 5]]);
    s.seedTrail("AC1", "f1", [[2, 2], [3, 3]]);
    expect(s.home("AC1")).toEqual([2, 2]);
    expect(s.trail("AC1")).toEqual([[2, 2], [3, 3], [5, 5]]);
  });

  it("logs changes of state, not every message", () => {
    const s = new LiveStore();
    s.apply({ type: "snapshot", items: [ac({})] });
    s.apply({ type: "live", sn: "AC1", data: ac({ airborne: true }) });
    s.apply({ type: "live", sn: "AC1", data: ac({ airborne: true }) });
    s.apply({ type: "offline", sn: "AC1" });
    s.apply({ type: "live", sn: "AC1", data: ac({}) });
    expect(s.received).toBe(3);
    expect(s.log.map((e) => e.text)).toEqual(["ลงจอดแล้ว", "ออนไลน์", "ออฟไลน์", "ขึ้นบิน", "snapshot · 1 อุปกรณ์"]);
  });

  it("follows who has control, also across a reconnect", () => {
    const s = new LiveStore();
    const c: ControlSession = { id: "c1", aircraft_sn: "AC1", rc_sn: "RC1", holder: "op", state: "requested", started_at: "" };
    s.apply({ type: "control", sn: "AC1", control: c });
    expect(canCommand(s.control("AC1"), "op")).toBe(false);
    s.apply({ type: "control", sn: "AC1", control: { ...c, state: "authorized" } });
    expect(canCommand(s.control("AC1"), "op")).toBe(true);
    expect(canCommand(s.control("AC1"), "other")).toBe(false);
    s.apply({ type: "control", sn: "AC1", control: { ...c, state: "ended", end_reason: "pilot_revoked" } });
    expect(s.control("AC1")).toBeUndefined();
    expect(s.controlEnd("AC1")).toBe("pilot_revoked");
    s.apply({ type: "snapshot", items: [ac({})], controls: [{ ...c, state: "authorized" }] });
    expect(s.control("AC1")?.holder).toBe("op");
    s.apply({ type: "snapshot", items: [ac({})] });
    expect(s.control("AC1")).toBeUndefined();
  });

  it("names the state and the heading", () => {
    expect(stateText(undefined)).toBe("ออฟไลน์");
    expect(stateText(ac({}))).toBe("จอดอยู่");
    expect(stateText(ac({ airborne: true, mode_code: 3 }))).toBe("กำลังบิน");
    expect(stateText(ac({ airborne: true, mode_code: 9 }))).toBe("กำลังบินกลับ");
    expect([-90, 0, 359.7, 102].map(compass)).toEqual([270, 0, 0, 102]);
  });

  it("marks offline", () => {
    const s = new LiveStore();
    s.apply({ type: "live", sn: "AC1", data: ac({}) });
    s.apply({ type: "offline", sn: "AC1" });
    expect(linkState(s.get("AC1")!)).toBe("offline");
    s.apply({ type: "offline", sn: "NOPE" }); // unknown: ignored
    expect(s.get("NOPE")).toBeUndefined();
  });

  it("calls an old status stale", () => {
    const now = Date.now();
    expect(linkState(ac({ ts: new Date(now - 11_000).toISOString() }), now)).toBe("stale");
    expect(linkState(ac({ ts: new Date(now - 1_000).toISOString() }), now)).toBe("online");
  });
});
