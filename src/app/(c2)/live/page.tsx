"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "react-redux";
import { Box, Chip } from "@mui/material";
import FiberManualRecordIcon from "@mui/icons-material/FiberManualRecord";
import { deviceName, useListDevicesQuery } from "@/features/fleet/fleetApi";
import LiveMap, { type LiveMapHandle } from "@/features/live/LiveMap";
import LivePanel from "@/features/live/LivePanel";
import LiveReadout from "@/features/live/LiveReadout";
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
    <Box sx={{ display: "flex", flexDirection: { xs: "column-reverse", md: "row" }, height: { md: "100vh" }, minHeight: 420 }}>
      <Box sx={{ width: { md: 340 }, flexShrink: 0, overflow: "hidden", bgcolor: "background.paper" }}>
        <LivePanel store={live} devices={devices} selected={selected} onSelect={select} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Box sx={{ flex: 1, minHeight: { xs: 360, md: 0 }, height: { xs: 360, md: "auto" }, position: "relative" }}>
          <Box sx={{ position: "absolute", inset: 0 }}>
            <LiveMap store={live} names={names} selected={selected} onSelect={select} handle={mapHandle} />
          </Box>
          <Chip
            icon={<FiberManualRecordIcon sx={{ fontSize: 12 }} />}
            label={conn === "open" ? "ข้อมูลสด" : "กำลังเชื่อมต่อ…"}
            color={conn === "open" ? "success" : "warning"}
            sx={{ position: "absolute", top: 16, left: 16, zIndex: 2 }}
          />
        </Box>
        <LiveReadout store={live} devices={devices} selected={selected} />
      </Box>
    </Box>
  );
}
