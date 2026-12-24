import { backoff } from "@/features/live/liveSocket";

/** Reconnect when the picture has not moved for this long. */
export const STALL_MS = 10_000;

interface Options {
  /** Starts one connection; returns how to end it. */
  connect: (signal: AbortSignal, onError: () => void) => Promise<() => void>;
  /** Playback position; it stops moving when the picture does. */
  position: () => number;
  onPlaying: (playing: boolean) => void;
}

/** Keeps a live stream playing: reconnects with backoff after an error or a stall. */
export function keepPlaying({ connect, position, onPlaying }: Options): () => void {
  let stopped = false;
  let attempts = 0;
  let end = () => {};
  let timer: ReturnType<typeof setTimeout>;

  const run = async () => {
    const abort = new AbortController();
    let detach: (() => void) | null = null;
    let over = false;
    let last = position();
    let moved = Date.now();
    const watch = setInterval(() => {
      const now = position();
      const forward = now > last; // back to 0 is a new source, not a picture
      last = now;
      if (forward) {
        moved = Date.now();
        attempts = 0;
        onPlaying(true);
      } else if (typeof document !== "undefined" && document.hidden) {
        moved = Date.now(); // browsers pause video in background tabs
      } else if (Date.now() - moved > STALL_MS) {
        retry();
      }
    }, 500);

    end = () => {
      over = true;
      abort.abort();
      clearInterval(watch);
      detach?.();
      detach = null;
    };
    function retry() {
      if (over) return;
      end();
      onPlaying(false);
      timer = setTimeout(run, backoff(attempts++));
    }

    try {
      const d = await connect(abort.signal, retry);
      if (over) d();
      else detach = d;
    } catch {
      retry();
    }
  };

  void run();
  return () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(timer);
    end();
  };
}
