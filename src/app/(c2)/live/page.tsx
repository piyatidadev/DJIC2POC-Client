"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "react-redux";
import { Box, Chip, Paper } from "@mui/material";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import { deviceName, useListDevicesQuery } from "@/features/fleet/fleetApi";
import LiveMap, { type LiveMapHandle } from "@/features/live/LiveMap";
import LivePanel from "@/features/live/LivePanel";
import { LiveSocket, type SocketState } from "@/features/live/liveSocket";
import { LiveStore } from "@/features/live/liveStore";
import type { AppStore } from "@/store/store";

/** ปฏิบัติการ: live map of every approved aircraft and controller (doc: สถานะสด). */
export default function LivePage() {
  const reduxStore = useStore() as AppStore;
  const live = useMemo(() => new LiveStore(), []);
  const [conn, setConn] = useState<SocketState>("connecting");
  const [selected, setSelected] = useState<string | null>(null);
  const mapHandle = useRef<LiveMapHandle | null>(null);
  // Names, links and approval changes; positions come over the WebSocket.
  const { data: devices = [] } = useListDevicesQuery(undefined, { pollingInterval: 30_000 });
  const names = useMemo(() => new Map(devices.map((d) => [d.sn, deviceName(d, d.sn)])), [devices]);

  useEffect(() => {
    const s = new LiveSocket(reduxStore, live, setConn);
    s.start();
    return () => s.stop();
  }, [reduxStore, live]);

  const select = (sn: string) => {
    setSelected(sn);
    mapHandle.current?.flyTo(sn);
  };

  return (
    <Box sx={{ display: "flex", gap: 2, height: "calc(100vh - 48px - 48px)", minHeight: 420 }}>
      <Paper elevation={0} sx={{ flex: 1, overflow: "hidden", position: "relative" }}>
        <LiveMap store={live} names={names} selected={selected} onSelect={select} handle={mapHandle} />
        <Chip
          size="small"
          icon={<FiberManualRecordIcon sx={{ fontSize: 12 }} />}
          label={conn === "open" ? "สด" : "กำลังเชื่อมต่อ…"}
          color={conn === "open" ? "success" : "warning"}
          sx={{ position: "absolute", top: 10, left: 10, zIndex: 2 }}
        />
      </Paper>
      <Paper elevation={0} sx={{ width: 320, flexShrink: 0, overflow: "hidden" }}>
        <LivePanel store={live} devices={devices} selected={selected} onSelect={select} />
      </Paper>
    </Box>
  );
}
