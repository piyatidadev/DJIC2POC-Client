import {
  createApi,
  fetchBaseQuery,
  type BaseQueryFn,
  type FetchArgs,
  type FetchBaseQueryError,
} from "@reduxjs/toolkit/query/react";
import { loggedOut, sessionReceived } from "@/features/auth/authSlice";
import type { ApiError } from "@/features/auth/types";
import { refreshOnce } from "./refresh";

interface StateWithAuth {
  auth: { accessToken: string | null };
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: "/api/v1",
  credentials: "same-origin",
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as StateWithAuth).auth.accessToken;
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return headers;
  },
});

/** On 401, refresh once (shared) and retry; if refresh fails, log out. */
const baseQueryWithReauth: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (
  args,
  api,
  extra,
) => {
  let result = await rawBaseQuery(args, api, extra);
  const url = typeof args === "string" ? args : args.url;
  if (result.error?.status === 401 && !url.startsWith("/auth/")) {
    const session = await refreshOnce();
    if (session) {
      api.dispatch(sessionReceived(session));
      result = await rawBaseQuery(args, api, extra);
    } else {
      api.dispatch(loggedOut());
    }
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Me", "User", "Media", "Device", "Enrollment", "Alert", "Zone", "Stream"],
  endpoints: () => ({}),
});

/** Message from the server's {"error":{...}} body, or a fallback. */
export function errorMessage(err: unknown, fallback = "เกิดข้อผิดพลาด กรุณาลองใหม่"): string {
  const e = err as FetchBaseQueryError | undefined;
  if (e && typeof e === "object" && "data" in e) {
    const msg = (e.data as ApiError | undefined)?.error?.message;
    if (msg) return msg;
  }
  if (e && typeof e === "object" && "status" in e && e.status === "FETCH_ERROR") return "เชื่อมต่อเซิร์ฟเวอร์ไม่ได้";
  return fallback;
}
