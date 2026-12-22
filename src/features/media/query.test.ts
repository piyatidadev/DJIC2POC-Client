import { describe, expect, it } from "vitest";
import { filterQuery, formatBytes, formatLatLng, presetRange } from "./query";
import { emptyFilter } from "./types";

describe("filterQuery", () => {
  it("is empty for no filter", () => {
    expect(filterQuery(emptyFilter)).toBe("");
  });

  it("sends every filter in the server's format", () => {
    const q = new URLSearchParams(
      filterQuery(
        {
          lenses: ["zoom", "ir"],
          aircraft: ["SN2", "SN1"],
          kind: "photo",
          from: "2026-12-21T00:00:00+07:00",
          to: "2026-12-22T00:00:00+07:00",
          bbox: [100.1, 13.5, 100.9, 14.1],
        },
        { limit: "60" },
      ).slice(1),
    );
    expect(q.get("lens")).toBe("ir,zoom");
    expect(q.get("aircraft_sn")).toBe("SN1,SN2");
    expect(q.get("kind")).toBe("photo");
    expect(q.get("from")).toBe("2026-12-20T17:00:00.000Z");
    expect(q.get("to")).toBe("2026-12-21T17:00:00.000Z");
    expect(q.get("bbox")).toBe("100.10000,13.50000,100.90000,14.10000");
    expect(q.get("limit")).toBe("60");
  });
});

describe("helpers", () => {
  it("presetRange", () => {
    const now = new Date("2026-12-21T12:00:00Z");
    expect(presetRange("all", now)).toEqual({ from: null, to: null });
    expect(presetRange("24h", now).from).toBe("2026-12-20T12:00:00.000Z");
    expect(presetRange("7d", now).from).toBe("2026-12-14T12:00:00.000Z");
  });
  it("formatBytes / formatLatLng", () => {
    expect(formatBytes(null)).toBe("—");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(12_582_912)).toBe("12.0 MB");
    expect(formatLatLng(13.75, 100.5)).toBe("13.750000, 100.500000");
    expect(formatLatLng(null, 1)).toBe("—");
  });
});
