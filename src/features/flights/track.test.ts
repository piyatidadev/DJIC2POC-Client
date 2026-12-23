import { describe, expect, it } from "vitest";
import { elevationPath, formatDuration, indexAt } from "./track";

describe("flight track helpers", () => {
  it("indexAt picks the last point at or before the time", () => {
    const secs = [0, 1, 2, 30, 31];
    expect([-1, 0, 1.9, 2, 29, 30, 99].map((t) => indexAt(secs, t))).toEqual([0, 0, 1, 2, 2, 3, 4]);
  });

  it("elevationPath breaks at missing heights and lost signal", () => {
    expect(elevationPath([0, 1, 2, 3, 50, 100], [0, 10, null, 5, 10, 10], 0, 10, 100, 100)).toBe(
      "M0.0,100.0L1.0,0.0M3.0,50.0M50.0,0.0M100.0,0.0",
    );
  });

  it("formatDuration", () => {
    expect([0, 65.9, 125, 3725, -3].map(formatDuration)).toEqual(["0:00", "1:05", "2:05", "1:02:05", "0:00"]);
  });
});
