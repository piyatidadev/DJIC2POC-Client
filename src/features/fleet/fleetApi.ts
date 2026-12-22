import { baseApi } from "@/features/api/baseApi";

export type DeviceStatus = "pending" | "active" | "rejected" | "disabled";

/** GET /api/v1/fleet/devices item (fleet usecase.DeviceView), fields the console uses. */
export interface Device {
  sn: string;
  kind: "aircraft" | "rc";
  model_name: string | null;
  callsign: string | null;
  status: DeviceStatus;
  capability: "view" | "payload" | "fly";
  linked_sn: string | null;
  last_seen_at: string | null;
  model: { key: string; name: string; known: boolean };
}

export const fleetApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listDevices: b.query<Device[], { status?: DeviceStatus } | void>({
      query: (a) => ({ url: "/fleet/devices", params: a?.status ? { status: a.status } : undefined }),
      transformResponse: (r: { items: Device[] }) => r.items,
      providesTags: ["Device"],
    }),
  }),
});

export const { useListDevicesQuery } = fleetApi;

/** Name to show for a device: callsign, else model, else SN. */
export function deviceName(d: Device | undefined, sn: string): string {
  return d?.callsign || d?.model_name || sn;
}
