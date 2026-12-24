import { baseApi } from "@/features/api/baseApi";
import type { Zone, ZoneKind, ZonePolygon } from "./zones";

interface ZoneBody {
  name: string;
  kind: ZoneKind;
  geom: ZonePolygon;
}

export const zonesApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listZones: b.query<Zone[], void>({
      query: () => "/zones",
      transformResponse: (r: { items: Zone[] }) => r.items,
      providesTags: ["Zone"],
    }),
    createZone: b.mutation<Zone, ZoneBody>({
      query: (body) => ({ url: "/zones", method: "POST", body }),
      invalidatesTags: ["Zone"],
    }),
    updateZone: b.mutation<Zone, { id: string; active?: boolean } & Partial<ZoneBody>>({
      query: ({ id, ...body }) => ({ url: `/zones/${id}`, method: "PATCH", body }),
      invalidatesTags: ["Zone"],
    }),
    deleteZone: b.mutation<void, string>({
      query: (id) => ({ url: `/zones/${id}`, method: "DELETE" }),
      invalidatesTags: ["Zone"],
    }),
  }),
});

export const { useListZonesQuery, useCreateZoneMutation, useUpdateZoneMutation, useDeleteZoneMutation } = zonesApi;
