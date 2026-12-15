import { describe, expect, it } from "vitest";
import reducer, { loggedOut, sessionReceived, userUpdated } from "./authSlice";
import { roleAtLeast, type SessionResponse, type User } from "./types";

const user: User = {
  id: "u1",
  username: "operator.demo",
  display_name: "ผู้ควบคุม",
  role: "operator",
  disabled: false,
  last_login_at: null,
  created_at: "",
  updated_at: "",
};
const session: SessionResponse = {
  access_token: "tok",
  token_type: "Bearer",
  expires_in: 900,
  expires_at: "2026-12-15T09:15:00Z",
  user,
};

describe("authSlice", () => {
  it("starts unknown, then authenticated, then anonymous", () => {
    let s = reducer(undefined, { type: "init" });
    expect(s.status).toBe("unknown");
    s = reducer(s, sessionReceived(session));
    expect(s).toMatchObject({ status: "authenticated", accessToken: "tok", user: { id: "u1" } });
    s = reducer(s, loggedOut());
    expect(s).toEqual({ status: "anonymous", accessToken: null, expiresAt: null, user: null });
  });

  it("updates the current user only", () => {
    let s = reducer(undefined, sessionReceived(session));
    s = reducer(s, userUpdated({ ...user, id: "other", display_name: "x" }));
    expect(s.user?.display_name).toBe("ผู้ควบคุม");
    s = reducer(s, userUpdated({ ...user, display_name: "ใหม่" }));
    expect(s.user?.display_name).toBe("ใหม่");
  });
});

describe("roleAtLeast", () => {
  it("orders admin > operator > viewer", () => {
    expect(roleAtLeast("admin", "operator")).toBe(true);
    expect(roleAtLeast("operator", "operator")).toBe(true);
    expect(roleAtLeast("viewer", "operator")).toBe(false);
    expect(roleAtLeast(undefined, "viewer")).toBe(false);
  });
});
