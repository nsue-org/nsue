"use client";

import { createTheme } from "@mui/material/styles";

export function createFormsMaterialTheme(accentHex = "#0b57d0") {
  return createTheme({
    palette: {
      mode: "light",
      primary: {
        main: accentHex,
      },
      secondary: {
        main: "#0f6220",
      },
      error: {
        main: "#b3261e",
      },
      background: {
        default: "#f8f9fa",
        paper: "#ffffff",
      },
      text: {
        primary: "#1f1f1f",
        secondary: "#5f6368",
      },
      divider: "#e0e3e7",
    },
    shape: {
      borderRadius: 12,
    },
    typography: {
      fontFamily: "var(--font-inter), 'Inter', 'Roboto', system-ui, sans-serif",
      h4: {
        fontWeight: 600,
        letterSpacing: "-0.025em",
      },
      h5: {
        fontWeight: 600,
        letterSpacing: "-0.02em",
      },
      h6: {
        fontWeight: 600,
        letterSpacing: "-0.015em",
      },
      button: {
        textTransform: "none",
        fontWeight: 500,
      },
    },
    components: {
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 999,
            paddingLeft: 18,
            paddingRight: 18,
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          outlined: {
            borderColor: "#e0e3e7",
          },
        },
      },
      MuiTextField: {
        defaultProps: {
          variant: "outlined",
          size: "small",
        },
      },
      MuiChip: {
        styleOverrides: {
          root: {
            fontWeight: 500,
          },
        },
      },
    },
  });
}
