"use client";

import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import { deviceLabel, useDeviceLinksQuery, type Device } from "./fleetApi";

const fmt = (s: string) => new Date(s).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" });

/** Which controllers and aircraft a device was paired with, newest first. */
export default function LinksDialog({ device, bySN, onClose }: {
  device: Device;
  bySN: Map<string, Device>;
  onClose: () => void;
}) {
  const { data, error, isLoading } = useDeviceLinksQuery(device.sn, { refetchOnMountOrArgChange: true });
  const other = device.kind === "aircraft" ? "rc_sn" : "aircraft_sn";
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>ประวัติการจับคู่ · {deviceLabel(device, device.sn)}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error">{errorMessage(error)}</Alert>}
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{device.kind === "aircraft" ? "รีโมต" : "โดรน"}</TableCell>
              <TableCell>เริ่ม</TableCell>
              <TableCell>สิ้นสุด</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && <TableRow><TableCell colSpan={3}>กำลังโหลด…</TableCell></TableRow>}
            {data?.length === 0 && <TableRow><TableCell colSpan={3}>ยังไม่เคยจับคู่</TableCell></TableRow>}
            {data?.map((l) => (
              <TableRow key={l.id}>
                <TableCell>{deviceLabel(bySN.get(l[other]), l[other])}</TableCell>
                <TableCell>{fmt(l.linked_at)}</TableCell>
                <TableCell>{l.unlinked_at ? fmt(l.unlinked_at) : "จับคู่อยู่"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>ปิด</Button></DialogActions>
    </Dialog>
  );
}
