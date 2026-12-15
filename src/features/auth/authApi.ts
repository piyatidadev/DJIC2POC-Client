import { baseApi } from "@/features/api/baseApi";
import { loggedOut, sessionReceived } from "./authSlice";
import type { SessionResponse, User } from "./types";

export const authApi = baseApi.injectEndpoints({
  endpoints: (b) => ({
    login: b.mutation<SessionResponse, { username: string; password: string }>({
      query: (body) => ({ url: "/auth/login", method: "POST", body }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(sessionReceived(data));
        } catch {
          // the login form shows the error from the mutation result
        }
      },
    }),
    logout: b.mutation<void, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          // log out locally even if the server is unreachable
        } finally {
          dispatch(loggedOut());
          dispatch(baseApi.util.resetApiState());
        }
      },
    }),
    me: b.query<User, void>({ query: () => "/me", providesTags: ["Me"] }),
  }),
});

export const { useLoginMutation, useLogoutMutation, useMeQuery } = authApi;
