import { baseApi } from "@/features/api/baseApi";

/** GET /api/v1/flights item (telemetry domain.FlightSummary). */
export interface Flight {
  id: string;
  aircraft_sn: string;
  started_at: string;
  ended_at: string | null; // null while flying
  distance_m: number;
  max_elevation: number | null; // above takeoff (m)
  photo_count: number;
}

/** GeoJSON Feature; each array in properties has one value per coordinate. */
export interface FlightTrack {
  type: "Feature";
  geometry: { type: "LineString"; coordinates: [number, number][] } | null; // null = no track stored
  properties: {
    flight_id: string;
    ts: string[];
    elevation: (number | null)[];
    h_speed: (number | null)[];
    heading: (number | null)[];
    battery: (number | null)[];
    mode_code: (number | null)[];
  };
}

interface FlightPage {
  items: Flight[];
  next_cursor: string | null;
}

export const flightsApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    /** Argument: aircraft SN, "" = every aircraft. */
    listFlights: b.infiniteQuery<FlightPage, string, string | null>({
      infiniteQueryOptions: { initialPageParam: null, getNextPageParam: (last) => last.next_cursor },
      query: ({ queryArg, pageParam }) => ({
        url: "/flights",
        params: { ...(queryArg && { aircraft_sn: queryArg }), ...(pageParam && { cursor: pageParam }) },
      }),
    }),
    // ended_at is part of the cache key only: landing fetches the last points.
    flightTrack: b.query<FlightTrack, Pick<Flight, "id" | "ended_at">>({
      query: ({ id }) => `/flights/${id}/track`,
    }),
  }),
});

export const { useListFlightsInfiniteQuery, useFlightTrackQuery } = flightsApi;
