import type { Metadata } from "next";
import type { ReactNode } from "react";
// Fonts are bundled at build time so the console works without internet.
import "@fontsource/ibm-plex-sans-thai/400.css";
import "@fontsource/ibm-plex-sans-thai/500.css";
import "@fontsource/ibm-plex-sans-thai/600.css";
import Providers from "@/components/Providers";

export const metadata: Metadata = {
  title: "DJI C2 POC",
  description: "ศูนย์ควบคุมโดรน DJI ผ่าน Pilot 2",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
