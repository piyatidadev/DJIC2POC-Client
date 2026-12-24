import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keepPlaying, STALL_MS } from "./keepPlaying";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function setup(connectImpl?: () => Promise<() => void>) {
  let pos = 0;
  const detach = vi.fn();
  const errors: (() => void)[] = [];
  const connect = vi.fn((_: AbortSignal, onError: () => void) => {
    errors.push(onError);
    return connectImpl?.() ?? Promise.resolve(detach);
  });
  const onPlaying = vi.fn();
  const stop = keepPlaying({ connect, position: () => pos, onPlaying });
  return { stop, connect, detach, errors, onPlaying, move: () => void pos++ };
}

it("reports playing once the picture moves, and reconnects when it stalls", async () => {
  const p = setup();
  p.move();
  await vi.advanceTimersByTimeAsync(500);
  expect(p.onPlaying).toHaveBeenLastCalledWith(true);

  await vi.advanceTimersByTimeAsync(STALL_MS + 1000);
  expect(p.onPlaying).toHaveBeenLastCalledWith(false);
  expect(p.detach).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1000);
  expect(p.connect).toHaveBeenCalledTimes(2);
  p.stop();
});

it("backs off while connecting fails, and one broken connection retries once", async () => {
  const p = setup(() => Promise.reject(new Error("no")));
  await vi.advanceTimersByTimeAsync(0);
  p.errors[0]!();
  await vi.advanceTimersByTimeAsync(1000); // 1 s, then 2 s
  expect(p.connect).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(1900);
  expect(p.connect).toHaveBeenCalledTimes(2);
  await vi.advanceTimersByTimeAsync(200);
  expect(p.connect).toHaveBeenCalledTimes(3);
  p.stop();
});

it("detaches a connection that finishes after stop, and never reconnects", async () => {
  let done: (d: () => void) => void = () => {};
  const p = setup(() => new Promise((r) => (done = r)));
  p.stop();
  expect(p.connect.mock.calls[0]![0].aborted).toBe(true);
  done(p.detach);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(p.detach).toHaveBeenCalledTimes(1);
  expect(p.connect).toHaveBeenCalledTimes(1);
});
