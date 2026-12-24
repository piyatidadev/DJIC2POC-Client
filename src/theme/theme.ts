"use client";

import { createTheme } from "@mui/material/styles";

// Same design tokens as the UXVC2 web (doc: "UI แบบ C2"), new code.
export const C2 = {
  bg: "#001528",
  work: "#04192E", // page background behind panels
  panel: "#0A243F",
  raised: "#17395A", // selected rows, quiet buttons
  line: "#1B3F61",
  accent: "#00B4D8",
  warn: "#FBBF24",
  danger: "#F87171",
  ok: "#34D399",
  muted: "#9FB0C3",
} as const;

export const theme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: C2.accent, contrastText: C2.bg },
    secondary: { main: C2.raised, contrastText: "#E8EEF5" },
    background: { default: C2.bg, paper: C2.panel },
    warning: { main: C2.warn },
    error: { main: C2.danger },
    success: { main: C2.ok },
    text: { primary: "#E8EEF5", secondary: C2.muted },
    divider: C2.line,
  },
  shape: { borderRadius: 10 },
  typography: {
    fontFamily: '"IBM Plex Sans Thai", system-ui, sans-serif',
    h5: { fontSize: 26, lineHeight: 1.4, fontWeight: 600 },
    h6: { fontSize: 20, lineHeight: 1.4, fontWeight: 600 },
    caption: { fontSize: 13, lineHeight: 1.5 },
    button: { textTransform: "none", fontWeight: 500 },
  },
  components: {
    MuiCssBaseline: { styleOverrides: { html: { colorScheme: "dark" } } },
    MuiPaper: { styleOverrides: { root: { backgroundImage: "none" } } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { whiteSpace: "nowrap" }, sizeSmall: { minHeight: 36, padding: "4px 14px" }, sizeMedium: { minHeight: 44, padding: "8px 18px" } },
    },
    MuiChip: { styleOverrides: { root: { borderRadius: 8, fontWeight: 500 } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 16 } } },
    MuiTableCell: {
      styleOverrides: {
        root: { borderColor: C2.line },
        head: { color: C2.muted, fontWeight: 500, fontSize: 13 },
        sizeSmall: { padding: "12px 16px" },
      },
    },
    MuiTableRow: { styleOverrides: { root: { "tbody > &:last-of-type > td": { borderBottom: 0 } } } },
    MuiToggleButton: {
      styleOverrides: {
        root: {
          textTransform: "none",
          borderColor: C2.line,
          "&.Mui-selected, &.Mui-selected:hover": { backgroundColor: C2.raised, color: "#fff" },
        },
        sizeSmall: { minHeight: 40, padding: "4px 14px" },
      },
    },
  },
});
