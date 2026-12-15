import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { SessionResponse, User } from "./types";

// The access token lives only in memory. The refresh token is an httpOnly
// cookie the browser sends to /api/v1/auth/*; JavaScript never sees it.
export type AuthStatus = "unknown" | "authenticated" | "anonymous";

export interface AuthState {
  status: AuthStatus;
  accessToken: string | null;
  expiresAt: string | null;
  user: User | null;
}

const initialState: AuthState = { status: "unknown", accessToken: null, expiresAt: null, user: null };

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    sessionReceived(state, a: PayloadAction<SessionResponse>) {
      state.status = "authenticated";
      state.accessToken = a.payload.access_token;
      state.expiresAt = a.payload.expires_at;
      state.user = a.payload.user;
    },
    userUpdated(state, a: PayloadAction<User>) {
      if (state.user?.id === a.payload.id) state.user = a.payload;
    },
    loggedOut() {
      return { ...initialState, status: "anonymous" as const };
    },
  },
});

export const { sessionReceived, userUpdated, loggedOut } = authSlice.actions;
export default authSlice.reducer;
