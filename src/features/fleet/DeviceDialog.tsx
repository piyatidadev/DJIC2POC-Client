"use client";

import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { errorMessage } from "@/features/api/baseApi";
import {
  useApproveDeviceMutation,
  useRejectDeviceMutation,
  useUpdateDeviceMutation,
  type Capability,
  type Device,
} from "./fleetApi";
import { capabilitiesUpTo, capabilityLabel } from "./rules";

interface Props {
  device: Device;
  /** The controller or aircraft it is paired with now. */
  linked?: Device;
  onClose: () => void;
}

/**
 * Review (approve or reject) a device, or edit an active one. Mount it with
 * the SN as key, so each device starts with its own values.
 */
export default function DeviceDialog({ device, linked, onClose }: Props) {
  // The list refreshes while the dialog is open; keep the mode it opened in.
  const [editing] = useState(device.status === "active");
  const [callsign, setCallsign] = useState(device.callsign ?? "");
  const [modelName, setModelName] = useState(device.model_name ?? "");
  const [capability, setCapability] = useState<Capability>(device.capability);
  const [withLinked, setWithLinked] = useState(true);
  const [approved, setApproved] = useState(false);
  const [approve, approving] = useApproveDeviceMutation();
  const [update, updating] = useUpdateDeviceMutation();
  const [reject, rejecting] = useRejectDeviceMutation();

  const aircraft = device.kind === "aircraft";
  const busy = approving.isLoading || updating.isLoading || rejecting.isLoading;
  const error = approving.error ?? updating.error ?? rejecting.error;
  const pair = !editing && linked?.status === "pending" ? linked : undefined;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const edit = {
      sn: device.sn,
      callsign: callsign.trim(),
      ...(device.model.known ? {} : { model_name: modelName.trim() }),
      ...(aircraft ? { capability } : {}),
    };
    try {
      if (editing) {
        await update(edit).unwrap();
      } else {
        // If only the pair fails, "อนุมัติ" again retries just the pair.
        if (!approved) await approve(edit).unwrap();
        setApproved(true);
        if (pair && withLinked) await approve({ sn: pair.sn }).unwrap();
      }
      onClose();
    } catch {
      /* shown below */
    }
  };
  const onReject = async () => {
    try {
      await reject(device.sn).unwrap();
      onClose();
    } catch {
      /* shown below */
    }
  };

  const what = aircraft ? "โดรน" : "รีโมต";
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit}>
        <DialogTitle>{editing ? `แก้ไข${what}` : `ตรวจสอบ${what}ก่อนอนุมัติ`}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && (
              <Alert severity="error">
                {approved && `อนุมัติ${what}แล้ว แต่อุปกรณ์ที่จับคู่ยังไม่สำเร็จ: `}
                {errorMessage(error)}
              </Alert>
            )}
            <Typography variant="body2" color="text.secondary">
              SN {device.sn}
              <br />
              {device.model.known ? device.model.name : `ไม่ทราบรุ่น (${device.model.key})`}
              {device.linked_sn && (
                <>
                  <br />
                  จับคู่กับ{aircraft ? "รีโมต" : "โดรน"} {device.linked_sn}
                </>
              )}
            </Typography>
            <TextField label="ชื่อเรียก" value={callsign} onChange={(e) => setCallsign(e.target.value)}
              helperText={aircraft ? "ต้องไม่ซ้ำกับอุปกรณ์อื่น เช่น Alpha-1" : "ไม่ใส่ก็ได้ แต่ต้องไม่ซ้ำกับอุปกรณ์อื่น"}
              required={aircraft} disabled={approved} autoFocus slotProps={{ htmlInput: { maxLength: 32 } }} />
            {!device.model.known && (
              <TextField label="ชื่อรุ่น" value={modelName} onChange={(e) => setModelName(e.target.value)}
                helperText="ระบบยังไม่รู้จักรุ่นนี้" disabled={approved} slotProps={{ htmlInput: { maxLength: 64 } }} />
            )}
            {aircraft && (
              <TextField select label="ทำได้" value={capability} disabled={approved}
                onChange={(e) => setCapability(e.target.value as Capability)}
                helperText={`รุ่นนี้ตั้งได้สูงสุด: ${capabilityLabel[device.model.max_capability]}`}>
                {capabilitiesUpTo(device.model.max_capability).map((c) => (
                  <MenuItem key={c} value={c}>{capabilityLabel[c]}</MenuItem>
                ))}
              </TextField>
            )}
            {pair && (
              <FormControlLabel
                control={<Checkbox checked={withLinked} onChange={(e) => setWithLinked(e.target.checked)} />}
                label={`อนุมัติ${aircraft ? "รีโมต" : "โดรน"}ที่จับคู่อยู่ด้วย (ข้อมูลจะไหลเมื่ออนุมัติครบทั้งคู่)`}
              />
            )}
            {!editing && linked && linked.status !== "pending" && linked.status !== "active" && (
              <Alert severity="warning">อุปกรณ์ที่จับคู่อยู่ถูกระงับหรือปฏิเสธ ข้อมูลจะยังไม่ไหลจนกว่าจะเปิดใช้</Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          {device.status === "pending" && !approved && (
            <Button color="error" onClick={onReject} disabled={busy} sx={{ mr: "auto" }}>ปฏิเสธ</Button>
          )}
          <Button onClick={onClose}>{editing ? "ยกเลิก" : "ปิด"}</Button>
          <Button type="submit" variant="contained" disabled={busy || (aircraft && !callsign.trim())}>
            {editing ? "บันทึก" : "อนุมัติ"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
