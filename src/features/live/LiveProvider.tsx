"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useStore } from "react-redux";
import { flightsApi } from "@/features/flights/flightsApi";
import type { AppStore } from "@/store/store";
import { LiveSocket, type SocketState } from "./liveSocket";
import { LiveStore } from "./liveStore";

const LiveContext = createContext<{ live: LiveStore; conn: SocketState } | null>(null);

export function useLive() {
  const v = useContext(LiveContext);
  if (!v) throw new Error("useLive needs LiveProvider");
  return v;
}

/** One WebSocket for every C2 screen: the top bar shows its state everywhere. */
export default function LiveProvider({ children }: { children: ReactNode }) {
  const reduxStore = useStore() as AppStore;
  const live = useMemo(() => new LiveStore(), []);
  const [conn, setConn] = useState<SocketState>("connecting");
  const asked = useRef(new Set<string>());

  useEffect(() => {
    // Flights already under way: fetch the track so far, once per flight. If
    // that fails the trail starts from now and the takeoff point is not shown.
    const unsubscribe = live.subscribe((changed) => {
      for (const sn of changed) {
        const l = live.get(sn);
        const id = l?.flight_id;
        if (!l?.airborne || !id || asked.current.has(id)) continue;
        asked.current.add(id);
        if (live.home(sn)) continue; // seen taking off
        void reduxStore
          .dispatch(flightsApi.endpoints.flightTrack.initiate({ id, ended_at: null }, { subscribe: false, forceRefetch: true }))
          .then(({ data }) => live.seedTrail(sn, id, data?.geometry?.coordinates ?? []));
      }
    });
    const s = new LiveSocket(reduxStore, live, setConn);
    s.start();
    return () => {
      s.stop();
      unsubscribe();
    };
  }, [reduxStore, live]);

  const value = useMemo(() => ({ live, conn }), [live, conn]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
