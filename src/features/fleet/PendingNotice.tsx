"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Alert, Button, Snackbar } from "@mui/material";
import { roleAtLeast } from "@/features/auth/types";
import { useAppSelector } from "@/store/store";
import { useListDevicesQuery, type Device } from "./fleetApi";
import { newlyPending, pendingNotice } from "./rules";

/** Devices waiting for approval. Only admins can act on them, so others get none. */
export function usePendingDevices(): Device[] | undefined {
  const isAdmin = roleAtLeast(useAppSelector((s) => s.auth.user?.role), "admin");
  // Doc: a new controller shows up for the admin within 5 seconds.
  const { data } = useListDevicesQuery({ status: "pending" }, { pollingInterval: 3000, skip: !isAdmin });
  return isAdmin ? data : undefined;
}

/** Tells the admin, on any screen, that a new device asks to join the fleet. */
export default function PendingNotice({ pending }: { pending: Device[] | undefined }) {
  const path = usePathname();
  const known = useRef<ReadonlySet<string> | null>(null);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!pending) return;
    const fresh = newlyPending(known.current, pending);
    known.current = new Set(pending.map((d) => d.sn));
    if (fresh.length) {
      setMessage(pendingNotice(fresh));
      setOpen(true);
    } else if (!pending.length) {
      setOpen(false); // all handled, here or by another admin
    }
  }, [pending]);

  return (
    <Snackbar open={open} autoHideDuration={15_000} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      onClose={(_, reason) => reason !== "clickaway" && setOpen(false)}>
      <Alert severity="warning" variant="filled" onClose={() => setOpen(false)}
        action={path.startsWith("/fleet") ? undefined : (
          <Button component={Link} href="/fleet" color="inherit" size="small" onClick={() => setOpen(false)}>
            ไปหน้า Fleet
          </Button>
        )}>
        {message}
      </Alert>
    </Snackbar>
  );
}
