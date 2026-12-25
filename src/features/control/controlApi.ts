import { baseApi } from "@/features/api/baseApi";
import type { CommandResult, ControlSession, Plan, Target } from "./control";

const base = "/control/sessions";

// No tags: sessions arrive over the WebSocket (LiveStore), also the caller's own.
export const controlApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    requestControl: b.mutation<ControlSession, string>({
      query: (aircraft_sn) => ({ url: base, method: "POST", body: { aircraft_sn } }),
    }),
    releaseControl: b.mutation<void, string>({
      query: (id) => ({ url: `${base}/${id}`, method: "DELETE" }),
    }),
    /** Dry run of the server's checks; sends nothing to the aircraft. */
    checkTarget: b.query<Plan, { id: string; target: Target }>({
      query: ({ id, target }) => ({ url: `${base}/${id}/check`, method: "POST", body: target }),
      keepUnusedDataFor: 0,
    }),
    flyTo: b.mutation<CommandResult, { id: string; target: Target; how: "flyto" | "update" | "takeoff" }>({
      query: ({ id, target, how }) => ({
        url: `${base}/${id}/${how === "takeoff" ? "takeoff" : "flyto"}`, method: how === "update" ? "PUT" : "POST", body: target,
      }),
    }),
    command: b.mutation<CommandResult, { id: string; path: "flyto/stop" | "rth" | "rth/cancel" }>({
      query: ({ id, path }) => ({ url: `${base}/${id}/${path}`, method: "POST" }),
    }),
    camera: b.mutation<CommandResult, { id: string; action: "photo" | "gimbal_reset" }>({
      query: ({ id, action }) => ({ url: `${base}/${id}/camera`, method: "POST", body: { action } }),
    }),
  }),
});

export const {
  useRequestControlMutation, useReleaseControlMutation, useCheckTargetQuery, useFlyToMutation, useCommandMutation, useCameraMutation,
} = controlApi;
