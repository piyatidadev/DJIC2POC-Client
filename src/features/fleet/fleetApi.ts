import { baseApi } from "@/features/api/baseApi";
import type { Live } from "@/features/live/types";

export type DeviceStatus = "pending" | "active" | "rejected" | "disabled";
export type Capability = "view" | "payload" | "fly";

/** GET /api/v1/fleet/devices item (fleet usecase.DeviceView), fields the console uses. */
export interface Device {
  sn: string;
  kind: "aircraft" | "rc";
  model_name: string | null;
  callsign: string | null;
  status: DeviceStatus;
  capability: Capability;
  firmware: string | null;
  linked_sn: string | null;
  last_seen_at: string | null; // last update_topo, or last osd once offline; live osd times come from /telemetry/latest
  created_at: string;
  model: { key: string; name: string; known: boolean; max_capability: Capability };
}

/** Missing fields stay as they are; "" clears callsign or model_name. */
export interface DeviceEdit {
  callsign?: string;
  model_name?: string;
  capability?: Capability;
}

export interface Enrollment {
  id: string;
  auto_approve: boolean;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  used_by_rc_sn: string | null;
  state: "active" | "used" | "expired";
}

/** The plain code is only in this answer; the server keeps its hash. */
export type EnrollmentCode = Omit<Enrollment, "state"> & { code: string };

export interface GatewayLink {
  id: number;
  rc_sn: string;
  aircraft_sn: string;
  linked_at: string;
  unlinked_at: string | null;
}

export const fleetApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listDevices: b.query<Device[], { status?: DeviceStatus } | void>({
      query: (a) => ({ url: "/fleet/devices", params: a?.status ? { status: a.status } : undefined }),
      transformResponse: (r: { items: Device[] }) => r.items,
      providesTags: ["Device"],
    }),
    deviceLinks: b.query<GatewayLink[], string>({
      query: (sn) => `/fleet/devices/${sn}/links`,
      transformResponse: (r: { items: GatewayLink[] }) => r.items,
      providesTags: ["Device"],
    }),
    updateDevice: b.mutation<Device, { sn: string } & DeviceEdit>({
      query: ({ sn, ...body }) => ({ url: `/fleet/devices/${sn}`, method: "PATCH", body }),
      invalidatesTags: ["Device"],
    }),
    approveDevice: b.mutation<Device, { sn: string } & DeviceEdit>({
      query: ({ sn, ...body }) => ({ url: `/fleet/devices/${sn}/approve`, method: "POST", body }),
      invalidatesTags: ["Device"],
    }),
    rejectDevice: b.mutation<Device, string>({
      query: (sn) => ({ url: `/fleet/devices/${sn}/reject`, method: "POST" }),
      invalidatesTags: ["Device"],
    }),
    suspendDevice: b.mutation<Device, string>({
      query: (sn) => ({ url: `/fleet/devices/${sn}/suspend`, method: "POST" }),
      invalidatesTags: ["Device"],
    }),
    listEnrollments: b.query<Enrollment[], void>({
      query: () => "/fleet/enrollments",
      transformResponse: (r: { items: Enrollment[] }) => r.items,
      providesTags: ["Enrollment"],
    }),
    createEnrollment: b.mutation<EnrollmentCode, { auto_approve: boolean }>({
      query: (body) => ({ url: "/fleet/enrollments", method: "POST", body }),
      invalidatesTags: ["Enrollment"],
    }),
    revokeEnrollment: b.mutation<void, string>({
      query: (id) => ({ url: `/fleet/enrollments/${id}`, method: "DELETE" }),
      invalidatesTags: ["Enrollment"],
    }),
    latestTelemetry: b.query<Live[], void>({
      query: () => "/telemetry/latest",
      transformResponse: (r: { items: Live[] | null }) => r.items ?? [],
    }),
  }),
});

export const {
  useListDevicesQuery,
  useDeviceLinksQuery,
  useUpdateDeviceMutation,
  useApproveDeviceMutation,
  useRejectDeviceMutation,
  useSuspendDeviceMutation,
  useListEnrollmentsQuery,
  useCreateEnrollmentMutation,
  useRevokeEnrollmentMutation,
  useLatestTelemetryQuery,
} = fleetApi;

/** Name to show for a device: callsign, else model, else SN. */
export function deviceName(d: Device | undefined, sn: string): string {
  return d?.callsign || d?.model_name || sn;
}

/** Like deviceName, plus the SN when there is no callsign: many devices share a model. */
export function deviceLabel(d: Device | undefined, sn: string): string {
  return d?.callsign || (d?.model_name ? `${d.model_name} (${sn})` : sn);
}
