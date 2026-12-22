import { describe, expect, it, vi } from "vitest";
import { BridgeError, Pilot, asBool, mockBridge, parseResult } from "./djiBridge";

describe("parseResult", () => {
  it("returns data of a code 0 result", () => {
    expect(parseResult("m", '{"code":0,"message":"ok","data":true}')).toBe(true);
  });
  it("throws on a non-zero code", () => {
    expect(() => parseResult("m", '{"code":1001,"message":"license invalid"}')).toThrow(BridgeError);
  });
  it("passes plain values through", () => {
    expect(parseResult("m", "5YSZL260021E9E")).toBe("5YSZL260021E9E");
    expect(parseResult("m", true)).toBe(true);
  });
});

describe("asBool", () => {
  it("accepts the bridge's true forms", () => {
    expect([true, "true", 1, "1"].every(asBool)).toBe(true);
    expect([false, "false", 0, undefined, null].some(asBool)).toBe(false);
  });
});

describe("Pilot with the mock bridge", () => {
  it("loads api and thing without leaking the password to the log", () => {
    const lines: string[] = [];
    vi.stubGlobal("window", {});
    const p = new Pilot(mockBridge("RC0000001", "AC0000001", (l) => lines.push(l)));
    expect(p.rcSN()).toBe("RC0000001");
    expect(p.aircraftSN()).toBe("AC0000001");
    p.loadApi("https://c2.example", "tok123456789");
    p.loadThing("ssl://c2.example:8883", "RC0000001", "secret-password");
    expect(p.isLoaded("thing")).toBe(true);
    expect(lines.join("\n")).not.toContain("secret-password");
    // Loading again unloads first instead of failing.
    p.loadThing("ssl://c2.example:8883", "RC0000001", "other");
    expect(p.isLoaded("thing")).toBe(true);
    vi.unstubAllGlobals();
  });
});
