import type { SessionResponse } from "@/features/auth/types";

/**
 * Calls POST /api/v1/auth/refresh at most once at a time.
 *
 * The server rotates the refresh token on every call and treats a reused
 * token as theft (it revokes every session of that user). Two parallel
 * refreshes with the same cookie, e.g. from React StrictMode or several
 * requests hitting 401 together, would log the user out. So every caller
 * shares the one in-flight request.
 */
let inflight: Promise<SessionResponse | null> | null = null;

export function refreshOnce(fetchFn: typeof fetch = fetch): Promise<SessionResponse | null> {
  if (!inflight) {
    inflight = (async () => {
      try {
        const res = await fetchFn("/api/v1/auth/refresh", { method: "POST", credentials: "same-origin" });
        if (!res.ok) return null;
        return (await res.json()) as SessionResponse;
      } catch {
        return null;
      } finally {
        inflight = null;
      }
    })();
  }
  return inflight;
}
