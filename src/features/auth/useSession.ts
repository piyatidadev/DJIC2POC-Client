"use client";

import { useEffect } from "react";
import { refreshOnce } from "@/features/api/refresh";
import { useAppDispatch, useAppSelector } from "@/store/store";
import { loggedOut, sessionReceived } from "./authSlice";

/**
 * Resolves the "unknown" state on page load by trying the refresh cookie
 * once. Returns the current auth state.
 */
export function useSession() {
  const auth = useAppSelector((s) => s.auth);
  const dispatch = useAppDispatch();

  useEffect(() => {
    if (auth.status !== "unknown") return;
    let live = true;
    refreshOnce().then((s) => {
      if (!live) return;
      dispatch(s ? sessionReceived(s) : loggedOut());
    });
    return () => {
      live = false;
    };
  }, [auth.status, dispatch]);

  return auth;
}
