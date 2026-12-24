"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Box, CircularProgress } from "@mui/material";
import AppShell from "@/components/AppShell";
import { useSession } from "@/features/auth/useSession";
import LiveProvider from "@/features/live/LiveProvider";

/** Every C2 screen needs a session; anonymous users go to /login. */
export default function C2Layout({ children }: { children: ReactNode }) {
  const auth = useSession();
  const router = useRouter();
  const path = usePathname();

  useEffect(() => {
    if (auth.status === "anonymous") router.replace(`/login?next=${encodeURIComponent(path)}`);
  }, [auth.status, path, router]);

  if (auth.status !== "authenticated") {
    return (
      <Box sx={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
        <CircularProgress />
      </Box>
    );
  }
  return <LiveProvider><AppShell>{children}</AppShell></LiveProvider>;
}
