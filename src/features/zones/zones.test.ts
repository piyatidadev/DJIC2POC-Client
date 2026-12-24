import { describe, expect, it } from "vitest";
import { toDraft, toPolygon, zoneBounds, type LngLat, type Zone } from "./zones";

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
});
