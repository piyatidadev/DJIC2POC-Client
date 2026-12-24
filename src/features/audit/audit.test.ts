import { describe, expect, it } from "vitest";
import { actionView, auditParams, emptyAuditFilter, formatDetail } from "./audit";

describe("audit", () => {
  it("auditParams leaves out empty filters", () => {
    expect(auditParams(emptyAuditFilter, null)).toEqual({});
    expect(auditParams({ type: "denied", user: "admin", from: "2026-12-20T17:00:00.000Z", to: null }, "42")).toEqual({
      type: "denied",
      user: "admin",
      from: "2026-12-20T17:00:00.000Z",
      cursor: "42",
    });
  });

  it("actionView falls back to the action code", () => {
    expect(actionView("auth.login_failed")).toEqual({ label: "เข้าระบบไม่สำเร็จ", tone: "error" });
    expect(actionView("control.takeoff")).toEqual({ label: "control.takeoff", tone: "default" });
  });

  it("formatDetail", () => {
    expect(formatDetail({})).toBe("");
    expect(formatDetail({ role: { from: "viewer", to: "admin" }, disabled: false, callsign: null, x: [1] })).toBe(
      "role: viewer → admin · disabled: false · x: [1]",
    );
    expect(formatDetail({ geom: { type: "Polygon", coordinates: [[[1, 1], [2, 1], [2, 2], [1, 1]]] } })).toBe("geom: 3 จุด");
    expect(formatDetail({ expires_at: "2026-12-23T10:50:12.038361+07:00" })).toMatch(/^expires_at: \d+\/12\/69 \d+:50$/);
  });
});
