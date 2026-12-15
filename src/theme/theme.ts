"use client";

import { createTheme } from "@mui/material/styles";

// Same design tokens as the UXVC2 web (doc: "UI แบบ C2"), new code.
export const C2 = {
  bg: "#001528",
  panel: "#0A243F",
  accent: "#00B4D8",
  warn: "#FBBF24",
  danger: "#F87171",
  ok: "#34D399",
  muted: "#94A3B8",
} as const;

export const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: C2.accent, contrastText: C2.bg },
    background: { default: C2.bg, paper: C2.panel },
    warning: { main: C2.warn },
    error: { main: C2.danger },
    success: { main: C2.ok },
    text: { primary: "#E2E8F0", secondary: C2.muted },
    divider: "rgba(148,163,184,0.18)",
  },
  shape: { borderRadius: 8 },
  typography: {
    fontFamily: "Poppins, Kanit, system-ui, sans-serif",
    button: { textTransform: "none", fontWeight: 500 },
  },
  components: {
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiAppBar: { styleOverrides: { root: { backgroundColor: C2.panel } } },
    MuiTableCell: { styleOverrides: { head: { color: C2.muted, fontWeight: 500 } } },
  },
});
