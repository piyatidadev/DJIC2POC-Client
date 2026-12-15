import type { NextConfig } from "next";

// In production Traefik sends /api/* to c2-server before it reaches Next.js.
// In `npm run dev` without Traefik, forward /api/* to a local c2-server so
// the refresh cookie stays same-origin.
const apiOrigin = process.env.C2_API_ORIGIN ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  output: "standalone",
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    if (process.env.NODE_ENV === "production") return [];
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
