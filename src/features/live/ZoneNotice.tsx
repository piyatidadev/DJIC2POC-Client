"use client";

import { useEffect, useRef, useState } from "react";
import { Alert, Box, Snackbar } from "@mui/material";
import { zoneBreach, type Zone } from "@/features/zones/zones";
import { linkState, position, type LiveStore } from "./liveStore";

/** Pops up for 5 seconds when a flying aircraft enters a no-fly zone or leaves the allowed ones. */
export default function ZoneNotice({ store, zones, names }: { store: LiveStore; zones: Zone[]; names: Map<string, string> }) {
  const known = useRef(new Map<string, string>());
  const [notice, setNotice] = useState<{ id: number; items: [sn: string, breach: string][] }>({ id: 0, items: [] });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const check = () => {
      let fresh = false;
      for (const l of store.all()) {
        // Without a current position, keep the last answer: a reconnect is not a new breach.
        if (l.kind !== "aircraft" || linkState(l) !== "online") continue;
        const pos = position(l);
        if (l.airborne && !pos) continue;
        const breach = l.airborne && pos ? zoneBreach(pos, zones) : null;
        if (!breach) {
          known.current.delete(l.sn);
        } else if (known.current.get(l.sn) !== breach) {
          known.current.set(l.sn, breach);
          fresh = true;
        }
      }
      if (!fresh) return;
      // Every aircraft in breach, so a second one does not hide the first.
      setNotice((n) => ({ id: n.id + 1, items: [...known.current] }));
      setOpen(true);
    };
    check();
    return store.subscribe(check);
  }, [store, zones]);

  return (
    <Snackbar key={notice.id} open={open} autoHideDuration={5000} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      onClose={(_, reason) => reason !== "clickaway" && setOpen(false)}>
      <Alert severity="error" variant="filled" onClose={() => setOpen(false)}>
        {notice.items.map(([sn, breach]) => <Box key={sn}>{names.get(sn) ?? sn} {breach}</Box>)}
      </Alert>
    </Snackbar>
  );
}
