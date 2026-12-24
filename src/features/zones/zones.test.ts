import { describe, expect, it } from "vitest";
import { toDraft, toPolygon, zoneBounds, zoneBreach, type LngLat, type Zone } from "./zones";

const points: LngLat[] = [[100.6, 14], [100.63, 14.01], [100.62, 14.03]];
const zone: Zone = { id: "z1", name: "A", kind: "allow", geom: toPolygon(points), active: true };

describe("zones", () => {
  it("closes the ring for the server and opens it again for editing", () => {
    expect(zone.geom.coordinates).toEqual([[...points, points[0]]]);
    expect(toDraft(zone)).toEqual({ id: "z1", name: "A", kind: "allow", points });
  });

  it("zoneBounds covers every zone", () => {
    const other = { ...zone, geom: toPolygon([[99, 15], [99.1, 15], [99.1, 15.1]]) };
    expect(zoneBounds([zone, other])).toEqual([[99, 14], [100.63, 15.1]]);
  });

  it("zoneBreach: inside a no-fly zone, or outside every allowed one", () => {
    const square = (w: number, e: number) => toPolygon([[w, 14], [e, 14], [e, 15], [w, 15]]);
    const allow = { ...zone, geom: square(100, 102) };
    const nofly: Zone = { ...zone, name: "B", kind: "nofly", geom: square(101, 102) };
    expect(zoneBreach([100.5, 14.5], [allow, nofly])).toBeNull();
    expect(zoneBreach([101.5, 14.5], [allow, nofly])).toContain('ห้ามบิน "B"');
    expect(zoneBreach([103, 14.5], [allow, nofly])).toContain("นอกเขตที่อนุญาต");
    expect(zoneBreach([103, 14.5], [allow, { ...allow, geom: square(102.5, 104) }])).toBeNull();
    expect(zoneBreach([103, 14.5], [nofly])).toBeNull();
    expect(zoneBreach([103, 14.5], [])).toBeNull();
  });
});
