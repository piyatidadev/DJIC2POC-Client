"use client";

import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import PersonAddIcon from "@mui/icons-material/PersonAdd";
import { errorMessage } from "@/features/api/baseApi";
import { roleAtLeast, roleLabel, type Role, type User } from "@/features/auth/types";
import { useCreateUserMutation, useListUsersQuery, useUpdateUserMutation } from "@/features/users/usersApi";
import { useAppSelector } from "@/store/store";

const ROLES: Role[] = ["viewer", "operator", "admin"];

const fmt = (s: string | null) =>
  s ? new Date(s).toLocaleString("th-TH", { dateStyle: "short", timeStyle: "short" }) : "—";

function CreateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [create, { isLoading, error, reset }] = useCreateUserMutation();
  const [f, setF] = useState({ username: "", display_name: "", role: "viewer" as Role, password: "" });

  const close = () => {
    setF({ username: "", display_name: "", role: "viewer", password: "" });
    reset();
    onClose();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await create(f).unwrap();
      close();
    } catch {
      /* shown below */
    }
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="xs">
      <form onSubmit={submit}>
        <DialogTitle>เพิ่มผู้ใช้</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{errorMessage(error)}</Alert>}
            <TextField label="ชื่อผู้ใช้" helperText="a-z 0-9 . _ - ยาว 3–32 ตัว" value={f.username}
              onChange={(e) => setF({ ...f, username: e.target.value })} required autoFocus />
            <TextField label="ชื่อที่แสดง" value={f.display_name}
              onChange={(e) => setF({ ...f, display_name: e.target.value })} required />
            <TextField select label="บทบาท" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
              {ROLES.map((r) => <MenuItem key={r} value={r}>{roleLabel[r]} ({r})</MenuItem>)}
            </TextField>
            <TextField label="รหัสผ่านเริ่มต้น" type="password" helperText="อย่างน้อย 10 ตัวอักษร" value={f.password}
              onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" required />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>ยกเลิก</Button>
          <Button type="submit" variant="contained" disabled={isLoading}>บันทึก</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const [update, { isLoading, error, reset }] = useUpdateUserMutation();
  const [pw, setPw] = useState("");
  const close = () => {
    setPw("");
    reset();
    onClose();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await update({ id: user.id, password: pw }).unwrap();
      close();
    } catch {
      /* shown below */
    }
  };
  return (
    <Dialog open={!!user} onClose={close} fullWidth maxWidth="xs">
      <form onSubmit={submit}>
        <DialogTitle>ตั้งรหัสผ่านใหม่ · {user?.username}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{errorMessage(error)}</Alert>}
            <Alert severity="info">ผู้ใช้จะถูกออกจากระบบทุกเครื่องเมื่อ access token ปัจจุบันหมดอายุ</Alert>
            <TextField label="รหัสผ่านใหม่" type="password" value={pw} onChange={(e) => setPw(e.target.value)}
              autoComplete="new-password" required autoFocus />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close}>ยกเลิก</Button>
          <Button type="submit" variant="contained" disabled={isLoading || pw.length < 10}>บันทึก</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export default function UsersPage() {
  const me = useAppSelector((s) => s.auth.user);
  const isAdmin = roleAtLeast(me?.role, "admin");
  const { data = [], isLoading, error } = useListUsersQuery(undefined, { skip: !isAdmin });
  const [update, { error: updateError }] = useUpdateUserMutation();
  const [creating, setCreating] = useState(false);
  const [pwUser, setPwUser] = useState<User | null>(null);

  if (!isAdmin) {
    return <Alert severity="warning">หน้านี้สำหรับผู้ดูแล (admin) เท่านั้น</Alert>;
  }

  return (
    <Stack spacing={3}>
      <Stack direction="row" alignItems="center">
        <Typography variant="h5" component="h1" sx={{ flex: 1 }}>ผู้ใช้และบทบาท</Typography>
        <Button variant="contained" startIcon={<PersonAddIcon />} onClick={() => setCreating(true)}>เพิ่มผู้ใช้</Button>
      </Stack>
      {(error || updateError) && <Alert severity="error">{errorMessage(error ?? updateError)}</Alert>}
      <Paper elevation={0} sx={{ overflowX: "auto", borderRadius: 2 }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>ชื่อผู้ใช้</TableCell>
              <TableCell>ชื่อที่แสดง</TableCell>
              <TableCell>บทบาท</TableCell>
              <TableCell>ใช้งาน</TableCell>
              <TableCell>เข้าระบบล่าสุด</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow><TableCell colSpan={6}>กำลังโหลด…</TableCell></TableRow>
            )}
            {data.map((u) => {
              const self = u.id === me?.id;
              const selfWhy = "ผู้ดูแลระงับหรือลดสิทธิ์ตัวเองไม่ได้";
              return (
                <TableRow key={u.id} hover>
                  <TableCell>
                    {u.username} {self && <Chip size="small" label="คุณ" sx={{ ml: 1 }} />}
                  </TableCell>
                  <TableCell>{u.display_name}</TableCell>
                  <TableCell>
                    <Tooltip title={self ? selfWhy : ""}>
                      <TextField select size="small" variant="standard" value={u.role} disabled={self}
                        onChange={(e) => update({ id: u.id, role: e.target.value as Role })}>
                        {ROLES.map((r) => <MenuItem key={r} value={r}>{roleLabel[r]}</MenuItem>)}
                      </TextField>
                    </Tooltip>
                  </TableCell>
                  <TableCell>
                    <Tooltip title={self ? selfWhy : u.disabled ? "ระงับอยู่" : "ใช้งานได้"}>
                      <span>
                        <Switch size="small" checked={!u.disabled} disabled={self}
                          onChange={(e) => update({ id: u.id, disabled: !e.target.checked })} />
                      </span>
                    </Tooltip>
                  </TableCell>
                  <TableCell>{fmt(u.last_login_at)}</TableCell>
                  <TableCell align="right">
                    <Button size="small" onClick={() => setPwUser(u)}>ตั้งรหัสผ่าน</Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Paper>
      <Typography variant="caption" color="text.secondary">
        เปลี่ยนบทบาท ระงับ หรือตั้งรหัสผ่านใหม่ จะยกเลิก refresh token ของผู้ใช้นั้นทันที และทุกการเปลี่ยนแปลงถูกบันทึกใน audit
      </Typography>
      <CreateDialog open={creating} onClose={() => setCreating(false)} />
      <PasswordDialog user={pwUser} onClose={() => setPwUser(null)} />
    </Stack>
  );
}
