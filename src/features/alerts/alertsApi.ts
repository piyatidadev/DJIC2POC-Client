import { baseApi } from "@/features/api/baseApi";

export type AlertLevel = 0 | 1 | 2;

/** GET /api/v1/alerts item (events.Alert). */
export interface DeviceAlert {
  id: number;
  ts: string;
  sn: string;
  level: AlertLevel;
  code: string; // DJI alarm code, the event method, or zone_nofly / zone_outside
  message: string;
  ack_by: string | null; // username
  ack_at: string | null;
}

interface AlertPage {
  items: DeviceAlert[];
  next_cursor: string | null;
}

export const alertsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listAlerts: b.infiniteQuery<AlertPage, AlertLevel | null, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.next_cursor },
      query: ({ queryArg: level, pageParam }) => ({
        url: "/alerts",
        params: { ...(level !== null && { level }), ...(pageParam && { cursor: pageParam }) },
      }),
      providesTags: ["Alert"],
    }),
    ackAlert: b.mutation<void, number>({
      query: (id) => ({ url: `/alerts/${id}/ack`, method: "POST" }),
      invalidatesTags: ["Alert"],
    }),
  }),
});

export const { useListAlertsInfiniteQuery, useAckAlertMutation } = alertsApi;
