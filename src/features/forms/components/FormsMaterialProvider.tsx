"use client";

import React, { useMemo } from "react";
import { ThemeProvider } from "@mui/material/styles";
import { createFormsMaterialTheme } from "../theme";

interface FormsMaterialProviderProps {
  accent?: string;
  children: React.ReactNode;
}

export function FormsMaterialProvider({
  accent = "#0b57d0",
  children,
}: FormsMaterialProviderProps) {
  const theme = useMemo(() => createFormsMaterialTheme(accent), [accent]);
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
