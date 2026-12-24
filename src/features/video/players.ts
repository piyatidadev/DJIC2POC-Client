export type Protocol = "whep" | "flv" | "hls";

/** POST /api/v1/live/streams/{id}/play: one path per protocol. */
export type PlayURLs = Record<Protocol, string>;

/** Delays are the design doc's estimates, not measured. */
export const PROTOCOLS: Record<Protocol, { label: string; delay: string }> = {
  whep: { label: "WebRTC", delay: "ช้าไม่ถึง 1 วิ" },
  flv: { label: "HTTP-FLV", delay: "ช้า 1–3 วิ" },
  hls: { label: "HLS", delay: "ช้า 5–10 วิ" },
};

type Stop = () => void;

/**
 * Attaches a stream to a <video>. `signal` cancels a start still under way;
 * onError reports that the stream broke afterwards. The returned function
 * detaches it.
 */
type Player = (video: HTMLVideoElement, url: string, signal: AbortSignal, onError: () => void) => Promise<Stop>;

const whep: Player = async (video, url, signal, onError) => {
  await import("webrtc-adapter");
  signal.throwIfAborted();
  const pc = new RTCPeerConnection();
  const stop = () => {
    pc.close();
    video.srcObject = null;
  };
  try {
    pc.addTransceiver("video", { direction: "recvonly" });
    pc.ontrack = (e) => {
      video.srcObject = e.streams[0] ?? new MediaStream([e.track]);
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") onError();
    };
    await pc.setLocalDescription(await pc.createOffer());
    const res = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/sdp" }, body: pc.localDescription!.sdp, signal,
    });
    if (!res.ok) throw new Error(`WHEP ${res.status}`);
    const sdp = await res.text();
    signal.throwIfAborted();
    await pc.setRemoteDescription({ type: "answer", sdp });
    return stop;
  } catch (e) {
    stop();
    throw e;
  }
};

const flv: Player = async (video, url, signal, onError) => {
  const { default: mpegts } = await import("mpegts.js");
  signal.throwIfAborted();
  if (!mpegts.isSupported()) throw new Error("HTTP-FLV not supported");
  const p = mpegts.createPlayer(
    { type: "flv", isLive: true, hasAudio: false, url: new URL(url, location.href).href },
    { enableStashBuffer: false, liveSync: true },
  );
  p.on(mpegts.Events.ERROR, onError);
  p.on(mpegts.Events.LOADING_COMPLETE, onError); // a live stream has no end: the server closed it
  p.attachMediaElement(video);
  p.load();
  return () => p.destroy();
};

const hls: Player = async (video, url, signal, onError) => {
  const { default: Hls } = await import("hls.js");
  signal.throwIfAborted();
  if (!Hls.isSupported()) {
    // iPhone Safari plays HLS itself and has no MediaSource.
    video.src = url;
    video.addEventListener("error", onError);
    return () => {
      video.removeEventListener("error", onError);
      video.removeAttribute("src");
      video.load();
    };
  }
  const h = new Hls();
  h.on(Hls.Events.ERROR, (_, d) => {
    if (d.fatal) onError();
  });
  h.loadSource(url);
  h.attachMedia(video);
  return () => h.destroy();
};

export const players: Record<Protocol, Player> = { whep, flv, hls };
