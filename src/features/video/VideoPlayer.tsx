"use client";

import { useEffect, useRef, useState } from "react";
import { Box, CircularProgress, Typography } from "@mui/material";
import { keepPlaying } from "./keepPlaying";
import { players, type Protocol } from "./players";
import { usePlayStreamMutation } from "./videoApi";

interface Props {
  streamId: string;
  protocol: Protocol;
  label: string;
}

/** One live picture. Remount it (key) for another stream or protocol. */
export default function VideoPlayer({ streamId, protocol, label }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [getURLs] = usePlayStreamMutation();

  useEffect(() => {
    const video = ref.current!;
    return keepPlaying({
      connect: async (signal, onError) => {
        const urls = await getURLs(streamId).unwrap();
        signal.throwIfAborted();
        return players[protocol](video, urls[protocol], signal, onError);
      },
      position: () => video.currentTime,
      onPlaying: setPlaying,
    });
  }, [streamId, protocol, getURLs]);

  return (
    <>
      <Box component="video" ref={ref} autoPlay muted playsInline aria-label={label}
        sx={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
      {!playing && (
        <Box role="status" sx={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", justifyItems: "center", gap: 1, bgcolor: "rgba(0,0,0,.6)" }}>
          <CircularProgress size={28} />
          <Typography variant="caption">กำลังต่อภาพ…</Typography>
        </Box>
      )}
    </>
  );
}
