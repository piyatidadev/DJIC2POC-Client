import { describe, expect, it } from "vitest";
import { LiveStore, TRAIL_MAX, linkState } from "./liveStore";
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
