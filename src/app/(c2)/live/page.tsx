"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Box } from "@mui/material";
import { canCommand } from "@/features/control/control";
import FlyDialog from "@/features/control/FlyDialog";
import { useListDevicesQuery } from "@/features/fleet/fleetApi";
import DronePanel from "@/features/live/DronePanel";
import LiveMap, { type LiveMapHandle } from "@/features/live/LiveMap";
import LivePanel from "@/features/live/LivePanel";
import { useLive } from "@/features/live/LiveProvider";
import ZoneNotice from "@/features/live/ZoneNotice";
import { useMediaPointsQuery } from "@/features/media/mediaApi";
import { emptyFilter } from "@/features/media/types";
import { useListZonesQuery } from "@/features/zones/zonesApi";
import { useAppSelector } from "@/store/store";
import { C2 } from "@/theme/theme";

const PHOTOS = 40; // newest on the map, as in the design doc
const POLL = { pollingInterval: 30_000, skipPollingIfUnfocused: true };

const chip = {
  bgcolor: "rgba(0,21,40,.82)", color: "#d6e6ee", fontSize: 13, px: 1.25, py: 0.5, borderRadius: 0.75,
  border: `1px solid ${C2.line}`, fontVariantNumeric: "tabular-nums",
} as const;

/** ปฏิบัติการ: aircraft list, live map, and the selected aircraft's picture and readings. */
export default function LivePage() {
  const { live } = useLive();
  const [picked, setPicked] = useState<string | null>(null);
  const username = useAppSelector((s) => s.auth.user?.username);
  const [target, setTarget] = useState<{ sn: string; lat: number; lng: number } | null>(null);
  const mapHandle = useRef<LiveMapHandle | null>(null);
  const coords = useRef<HTMLSpanElement>(null);
  // Names and approval changes; positions come over the WebSocket.
  const { data: devices } = useListDevicesQuery(undefined, { pollingInterval: 30_000 });
  const zones = useListZonesQuery(undefined, POLL);
  const media = useMediaPointsQuery(emptyFilter, POLL);

  const names = useMemo(() => new Map(devices?.map((d) => [d.sn, d.callsign || d.sn])), [devices]);
  const aircraft = useMemo(
    () => (devices ?? [])
      .filter((d) => d.kind === "aircraft" && d.status === "active")
      .sort((a, b) => (a.callsign || a.sn).localeCompare(b.callsign || b.sn)),
    [devices],
  );
  const activeZones = useMemo(() => zones.data?.filter((z) => z.active) ?? [], [zones.data]);
  const photos = useMemo(() => media.data?.items.slice(0, PHOTOS) ?? [], [media.data]);
  const device = aircraft.find((d) => d.sn === picked) ?? aircraft[0];
  const selected = device?.sn ?? null;

  // Until the user picks one, open on an aircraft that is reporting.
  useEffect(() => {
    if (picked || !aircraft.length) return;
    const pick = () => {
      const online = aircraft.find((d) => live.get(d.sn)?.online);
      if (online) setPicked(online.sn);
    };
    pick();
    return live.subscribe(pick);
  }, [picked, aircraft, live]);

  const select = (sn: string) => {
    setPicked(sn);
    mapHandle.current?.flyTo(sn);
  };

  const pane = { bgcolor: "background.paper", overflow: { md: "auto" }, minHeight: 0 } as const;
  return (
    <Box sx={{
      display: "grid", height: { md: "100%" },
      gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "210px minmax(0, 1fr) 280px", lg: "256px minmax(0, 1fr) 320px" },
      gridTemplateRows: { md: "minmax(0, 1fr)" },
    }}>
      <Box sx={{ ...pane, order: { xs: 2, md: 0 }, borderRight: { md: `1px solid ${C2.line}` } }}>
        <LivePanel store={live} aircraft={aircraft} names={names} selected={selected} onSelect={select} />
      </Box>
      <Box sx={{ position: "relative", height: { xs: 360, md: "auto" }, minHeight: 0 }}>
        <Box sx={{ position: "absolute", inset: 0 }}>
          <LiveMap
            store={live} names={names} selected={selected} onSelect={select} zones={activeZones} photos={photos} handle={mapHandle}
            picked={target}
            onPick={(lat, lng) => {
              if (selected && canCommand(live.control(selected), username)) setTarget({ sn: selected, lat, lng });
            }}
            // Written straight to the page: the mouse moves too often for React state.
            onPointer={(lat, lng) => {
              if (coords.current) coords.current.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
            }}
          />
        </Box>
        <Box sx={{ position: "absolute", top: 10, left: 10, right: 56, zIndex: 3, display: "flex", flexWrap: "wrap", gap: 0.75, pointerEvents: "none" }}>
          <Box component="span" sx={chip}>{process.env.NEXT_PUBLIC_MAP_STYLE ? "แผนที่ของระบบ" : "OpenStreetMap · ออนไลน์"}</Box>
          <Box component="span" ref={coords} aria-label="พิกัดใต้เมาส์" sx={{ ...chip, "&:empty": { display: "none" } }} />
          {/* A missing no-fly zone must not look like there is none. */}
          {zones.error && <Box component="span" role="alert" sx={{ ...chip, color: C2.warn, borderColor: C2.warn }}>โหลดเขตบินไม่ได้</Box>}
        </Box>
      </Box>
      <Box sx={{ ...pane, order: { xs: 1, md: 0 }, borderLeft: { md: `1px solid ${C2.line}` } }}>
        <DronePanel store={live} device={device} names={names} />
      </Box>
      {target && <FlyDialog store={live} {...target} name={names.get(target.sn) ?? target.sn} onClose={() => setTarget(null)} />}
      <ZoneNotice store={live} zones={activeZones} names={names} />
    </Box>
  );
}
