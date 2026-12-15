import { describe, expect, it, vi } from "vitest";
import { refreshOnce } from "./refresh";

const session = {
  access_token: "a",
  token_type: "Bearer",
  expires_in: 900,
  expires_at: "2026-12-15T09:15:00Z",
  user: { id: "u1", username: "viewer.demo", display_name: "v", role: "viewer" },
};

function deferred() {
  let resolve!: (r: Response) => void;
  const p = new Promise<Response>((r) => (resolve = r));
  return { p, resolve };
}

describe("refreshOnce", () => {
  it("shares one request between concurrent callers", async () => {
    const d = deferred();
    const fetchFn = vi.fn(() => d.p) as unknown as typeof fetch;

    const a = refreshOnce(fetchFn);
    const b = refreshOnce(fetchFn);
    const c = refreshOnce(fetchFn);
    d.resolve(new Response(JSON.stringify(session), { status: 200 }));

    const results = await Promise.all([a, b, c]);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(results.every((r) => r?.access_token === "a")).toBe(true);
  });

  it("starts a new request once the previous one finished", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(session))) as unknown as typeof fetch;
    await refreshOnce(fetchFn);
    await refreshOnce(fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it("returns null on 401 or network error", async () => {
    const unauthorized = vi.fn(async () => new Response("{}", { status: 401 })) as unknown as typeof fetch;
    expect(await refreshOnce(unauthorized)).toBeNull();
    const broken = vi.fn(async () => {
      throw new TypeError("network");
    }) as unknown as typeof fetch;
    expect(await refreshOnce(broken)).toBeNull();
  });

  it("posts to the auth refresh path with same-origin credentials", async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify(session))) as unknown as typeof fetch;
    await refreshOnce(fetchFn);
    expect(fetchFn).toHaveBeenCalledWith("/api/v1/auth/refresh", { method: "POST", credentials: "same-origin" });
  });
});
