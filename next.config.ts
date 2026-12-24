import type { NextConfig } from "next";

// In production Traefik sends /api/* and /pilot-api/* to c2-server before
// they reach Next.js. In `npm run dev` without Traefik, forward them to a
// local c2-server so the refresh cookie stays same-origin. (WebSockets are
// not forwarded: see NEXT_PUBLIC_WS_ORIGIN in .env.development.)
const apiOrigin = process.env.C2_API_ORIGIN ?? "http://localhost:8080";

// Live video (WHEP, HTTP-FLV, HLS) comes from SRS through the dev stack's Traefik.
const mediaOrigin = process.env.C2_MEDIA_ORIGIN ?? "http://localhost";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    if (process.env.NODE_ENV === "production") return [];
    return [
      { source: "/api/:path*", destination: `${apiOrigin}/api/:path*` },
      { source: "/pilot-api/:path*", destination: `${apiOrigin}/pilot-api/:path*` },
      { source: "/rtc/v1/whep", destination: `${mediaOrigin}/rtc/v1/whep/` },
      { source: "/live/:file([^/]+\\.(?:flv|m3u8|ts))", destination: `${mediaOrigin}/live/:file` },
    ];
  },
};

export default nextConfig;
