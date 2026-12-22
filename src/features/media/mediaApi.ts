import { baseApi } from "@/features/api/baseApi";
import { filterQuery } from "./query";
import type { MediaFacets, MediaFile, MediaFilter, MediaPage, MediaPoint } from "./types";

const PAGE = 60;

export const mediaApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    // Grid: keyset pages (next_cursor). Thumbnail links expire after
    // MEDIA_URL_TTL (30 min), so cached pages are not kept long.
    listMedia: b.infiniteQuery<MediaPage, MediaFilter, string | null>({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (last) => last.next_cursor,
      },
      query: ({ queryArg, pageParam }) =>
        `/media${filterQuery(queryArg, { limit: String(PAGE), ...(pageParam ? { cursor: pageParam } : {}) })}`,
      keepUnusedDataFor: 120,
      providesTags: ["Media"],
    }),
    // Map pins: the same filter without the map box, so panning never hides pins.
    mediaPoints: b.query<{ items: MediaPoint[]; truncated: boolean }, MediaFilter>({
      query: (f) => `/media/points${filterQuery({ ...f, bbox: null })}`,
      providesTags: ["Media"],
    }),
    mediaFacets: b.query<MediaFacets, void>({
      query: () => "/media/facets",
    }),
    getMedia: b.query<MediaFile, string>({
      query: (id) => `/media/${id}`,
      keepUnusedDataFor: 60,
    }),
  }),
});

export const { useListMediaInfiniteQuery, useMediaPointsQuery, useMediaFacetsQuery, useGetMediaQuery } = mediaApi;
