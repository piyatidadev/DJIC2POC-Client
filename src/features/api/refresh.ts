import type { SessionResponse } from "@/features/auth/types";

/** Name of the Web Lock that serialises refreshes across tabs. */
export const REFRESH_LOCK = "c2-auth-refresh";

/**
 * Calls POST /api/v1/auth/refresh at most once at a time.
 *
 * The server rotates the refresh token on every call and treats a reused
 * token as theft (it revokes every session of that user). Two parallel
 * refreshes with the same cookie would log the user out, so:
 * - within a tab, every caller shares the one in-flight request (React
 *   StrictMode, several requests hitting 401 together);
 * - across tabs, the request runs under a Web Lock, so a second tab waits
 *   until the first has stored the rotated cookie and then sends that one.
 */
let inflight: Promise<SessionResponse | null> | null = null;

export function refreshOnce(fetchFn: typeof fetch = fetch): Promise<SessionResponse | null> {
  if (!inflight) {
    inflight = (async () => {
      try {
        return await withTabLock(async () => {
          const res = await fetchFn("/api/v1/auth/refresh", { method: "POST", credentials: "same-origin" });
          if (!res.ok) return null;
          return (await res.json()) as SessionResponse;
        });
      } catch {
        return null;
      } finally {
        inflight = null;
      }
    })();
  }
  return inflight;
}

/** Runs fn under the cross-tab refresh lock, or directly where Web Locks are missing. */
async function withTabLock<T>(fn: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks) return fn();
  return await locks.request(REFRESH_LOCK, fn);
}
