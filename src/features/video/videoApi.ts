import { baseApi } from "@/features/api/baseApi";
import type { PlayURLs } from "./players";

/** GET /api/v1/live/streams item (live.Stream). */
export interface LiveStream {
  id: string;
  aircraft_sn: string;
  video_id: string;
  quality: number;
  status: "starting" | "live";
  started_by: string;
  started_at: string;
}

export const videoApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    listStreams: b.query<LiveStream[], void>({
      query: () => "/live/streams",
      transformResponse: (r: { items: LiveStream[] | null }) => r.items ?? [],
      providesTags: ["Stream"],
    }),
    startLive: b.mutation<LiveStream, { sn: string; quality: number }>({
      query: ({ sn, quality }) => ({ url: `/devices/${sn}/live/start`, method: "POST", body: { quality } }),
      // Also after an error: the old stream may have been closed.
      invalidatesTags: () => ["Stream"],
    }),
    stopLive: b.mutation<void, string>({
      query: (sn) => ({ url: `/devices/${sn}/live/stop`, method: "POST" }),
      invalidatesTags: () => ["Stream"],
    }),
    /** New addresses for every connection: their token lasts 5 minutes. */
    playStream: b.mutation<PlayURLs, string>({
      query: (id) => ({ url: `/live/streams/${id}/play`, method: "POST" }),
    }),
  }),
});

export const { useListStreamsQuery, useStartLiveMutation, useStopLiveMutation, usePlayStreamMutation } = videoApi;
