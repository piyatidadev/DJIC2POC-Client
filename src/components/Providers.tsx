"use client";

import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { makeStore } from "@/store/store";
import { theme } from "@/theme/theme";

export default function Providers({ children }: { children: ReactNode }) {
  const [store] = useState(makeStore);
  return (
    <AppRouterCacheProvider>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Provider store={store}>{children}</Provider>
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
