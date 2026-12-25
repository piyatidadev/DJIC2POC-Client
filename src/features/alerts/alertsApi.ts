import { baseApi } from "@/features/api/baseApi";

export type AlertLevel = 0 | 1 | 2;

/** GET /api/v1/alerts item (events.Alert). */
export interface DeviceAlert {
  id: number;
  ts: string;
  sn: string;
  level: AlertLevel;
  code: string; // DJI alarm code, the event method, or the server's own (SOURCES)
  message: string;
  ack_by: string | null; // username
  ack_at: string | null;
}

// The server's own codes (events package), by where it noticed them.
const SOURCES: Record<string, string> = {
  zone_nofly: "เขตบิน",
  zone_outside: "เขตบิน",
  flight_started: "osd (ตัดเที่ยวบิน)",
  flight_ended: "osd (ตัดเที่ยวบิน)",
  battery_low: "osd",
  wind_high: "osd",
  link_weak: "osd",
  live_start_push: "services_reply",
};

/** What the มาจาก column shows; the code of an HMS alarm is in its message. */
export const alertSource = (code: string) => SOURCES[code] ?? (code.startsWith("0x") ? "hms" : code);

interface AlertPage {
  items: DeviceAlert[];
  next_cursor: string | null;
}

export const alertsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listAlerts: b.infiniteQuery<AlertPage, { level?: AlertLevel; unacked?: true }, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.next_cursor },
      query: ({ queryArg, pageParam }) => ({
        url: "/alerts",
        params: { ...queryArg, ...(pageParam && { cursor: pageParam }) },
      }),
      providesTags: ["Alert"],
    }),
    /** Is any alert, of any age, still waiting for รับทราบ? */
    hasUnackedAlerts: b.query<boolean, void>({
      query: () => ({ url: "/alerts", params: { unacked: true, limit: 1 } }),
      transformResponse: (page: AlertPage) => page.items.length > 0,
      providesTags: ["Alert"],
    }),
    ackAlert: b.mutation<void, number>({
      query: (id) => ({ url: `/alerts/${id}/ack`, method: "POST" }),
      invalidatesTags: ["Alert"],
    }),
    /** Every waiting alert up to id up_to; ones that arrived later keep waiting. */
    ackAllAlerts: b.mutation<void, { up_to: number; level?: AlertLevel }>({
      query: (params) => ({ url: "/alerts/ack", method: "POST", params }),
      invalidatesTags: ["Alert"],
    }),
  }),
});

export const { useListAlertsInfiniteQuery, useHasUnackedAlertsQuery, useAckAlertMutation, useAckAllAlertsMutation } = alertsApi;
