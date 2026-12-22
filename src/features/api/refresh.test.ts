import { describe, expect, it, vi } from "vitest";
import { REFRESH_LOCK, refreshOnce } from "./refresh";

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

  it("runs the request under the cross-tab Web Lock, one tab at a time", async () => {
    // Fake navigator.locks: an exclusive lock queue like the browser's.
    let tail = Promise.resolve();
    const names: string[] = [];
    const request = vi.fn((name: string, cb: () => Promise<unknown>) => {
      names.push(name);
      const run = tail.then(cb);
      tail = run.then(
        () => undefined,
        () => undefined,
      );
      return run;
    });
    vi.stubGlobal("navigator", { locks: { request } });
    try {
      let active = 0;
      let peak = 0;
      const fetchFn = vi.fn(async () => {
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 5));
        active--;
        return new Response(JSON.stringify(session));
      }) as unknown as typeof fetch;

      // A second tab has its own module state, so model it by calling again
      // after this tab's in-flight request was started.
      const tabA = refreshOnce(fetchFn);
      await Promise.resolve();
      const tabB = (async () => {
        await tabA.catch(() => null);
        return refreshOnce(fetchFn);
      })();
      const [a, b] = await Promise.all([tabA, tabB]);
      expect(a?.access_token).toBe("a");
      expect(b?.access_token).toBe("a");
      expect(names.every((n) => n === REFRESH_LOCK)).toBe(true);
      expect(request).toHaveBeenCalledTimes(2);
      expect(peak).toBe(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
