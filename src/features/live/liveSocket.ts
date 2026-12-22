import { loggedOut, sessionReceived } from "@/features/auth/authSlice";
import { refreshOnce } from "@/features/api/refresh";
import type { AppStore } from "@/store/store";
import type { LiveStore } from "./liveStore";
import type { LiveMessage } from "./types";

export type SocketState = "connecting" | "open" | "closed";

/** Close codes from c2-server (telemetry handler). */
const CLOSE_SESSION = 4401;

/**
 * Where the browser opens the WebSocket. Same origin by default (Traefik
 * routes /api/* to c2-server). `npm run dev` sets NEXT_PUBLIC_WS_ORIGIN to
 * the local c2-server, because Next.js' dev rewrites do not carry WebSockets.
 */
export function wsURL(ticket: string, loc: Pick<Location, "protocol" | "host"> = window.location): string {
  const origin = process.env.NEXT_PUBLIC_WS_ORIGIN || `${loc.protocol === "https:" ? "wss:" : "ws:"}//${loc.host}`;
  return `${origin.replace(/\/$/, "")}/api/v1/ws?ticket=${encodeURIComponent(ticket)}`;
}

/** Backoff for the n-th reconnect: 1, 2, 4, 8, 15, 15 … seconds. */
export function backoff(n: number): number {
  return Math.min(15_000, 1000 * 2 ** n);
}

/**
 * Keeps one WebSocket to c2-server open while started: trades the access
 * token for a one-time ticket, feeds every message into the LiveStore and
 * reconnects with backoff. A 401 or a session-ended close refreshes the
 * token first (through the shared refreshOnce), or logs out if that fails.
 */
export class LiveSocket {
  private ws: WebSocket | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private stopped = true;

  constructor(
    private readonly store: AppStore,
    private readonly live: LiveStore,
    private readonly onState: (s: SocketState) => void,
  ) {}

  start() {
    if (!this.stopped) return;
    this.stopped = false;
    void this.connect();
  }

  stop() {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const ws = this.ws;
    this.ws = null;
    ws?.close(1000);
    this.onState("closed");
  }

  private async refresh(): Promise<boolean> {
    const s = await refreshOnce();
    if (s) {
      this.store.dispatch(sessionReceived(s));
      return true;
    }
    this.store.dispatch(loggedOut());
    return false;
  }

  private async ticket(): Promise<string | null> {
    for (let i = 0; i < 2; i++) {
      const token = this.store.getState().auth.accessToken;
      const res = await fetch("/api/v1/ws/ticket", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: "same-origin",
      });
      if (res.ok) return ((await res.json()) as { ticket: string }).ticket;
      if (res.status !== 401 || !(await this.refresh())) return null;
    }
    return null;
  }

  private retry() {
    if (this.stopped) return;
    this.onState("connecting");
    this.timer = setTimeout(() => void this.connect(), backoff(this.attempts++));
  }

  private async connect() {
    if (this.stopped) return;
    this.onState("connecting");
    let ticket: string | null;
    try {
      ticket = await this.ticket();
    } catch {
      this.retry();
      return;
    }
    if (this.stopped) return;
    if (!ticket) {
      if (this.store.getState().auth.status === "anonymous") return this.stop();
      this.retry();
      return;
    }
    const ws = new WebSocket(wsURL(ticket));
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      this.onState("open");
    };
    ws.onmessage = (e) => {
      try {
        this.live.apply(JSON.parse(e.data as string) as LiveMessage);
      } catch {
        // ignore a malformed message
      }
    };
    ws.onclose = (e) => {
      if (this.ws !== ws) return; // replaced or stopped
      this.ws = null;
      if (e.code === CLOSE_SESSION) {
        void this.refresh().then((ok) => (ok ? this.retry() : this.stop()));
        return;
      }
      this.retry();
    };
  }
}
