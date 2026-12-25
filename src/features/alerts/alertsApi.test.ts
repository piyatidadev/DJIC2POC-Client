import { configureStore } from "@reduxjs/toolkit";
import { afterEach, expect, test, vi } from "vitest";
import { baseApi } from "@/features/api/baseApi";
import { alertsApi, alertSource } from "./alertsApi";

afterEach(() => vi.unstubAllGlobals());

test("listAlerts sends only the filters that are set", async () => {
  const urls: string[] = [];
  // Node's Request takes no relative URL.
  vi.stubGlobal("Request", class extends Request {
    constructor(url: string, init?: RequestInit) { super(new URL(url, "http://localhost"), init); }
  });
  vi.stubGlobal("fetch", async (req: Request) => {
    urls.push(new URL(req.url).search);
    return Response.json({ items: [], next_cursor: null });
  });
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer, auth: () => ({ accessToken: null, user: null }) },
    middleware: (d) => d().concat(baseApi.middleware),
  });
  for (const arg of [{}, { unacked: true }, { level: 0, unacked: true }] as const) {
    await store.dispatch(alertsApi.endpoints.listAlerts.initiate(arg));
  }
  expect(urls).toEqual(["", "?unacked=true", "?level=0&unacked=true"]);
});

test("alertSource", () => {
  expect(["0x16100083", "return_home_info", "battery_low", "live_start_push"].map(alertSource))
    .toEqual(["hms", "return_home_info", "osd", "services_reply"]);
});
