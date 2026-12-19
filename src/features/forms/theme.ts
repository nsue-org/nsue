"use client";

import { createTheme } from "@mui/material/styles";

/**
 * Concentric radius scale for the NSUE Forms Material Design 3 system.
 * Outer container radius = inner radius + container padding (within tight bounds),
 * so nested cards, inputs, alerts, and rows always align cleanly.
 */
export const FORMS_RADIUS = {
  card: "12px", // Outer surfaces, cards, dialogs
  control: "8px", // Inputs, selects, nested option rows, inner cards
  micro: "6px", // Tiny chips, answer snippets, badges
  pill: "9999px", // Buttons, filter chips, progress tracks
} as const;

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
      // Base unit kept conservative so MUI components default cleanly to 8px
      borderRadius: 8,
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
            borderRadius: FORMS_RADIUS.pill,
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
          root: {
            borderRadius: FORMS_RADIUS.card,
          },
          outlined: {
            borderColor: "#e0e3e7",
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            borderRadius: FORMS_RADIUS.card,
            border: "1px solid #e0e3e7",
          },
        },
      },
      MuiAlert: {
        styleOverrides: {
          root: {
            borderRadius: FORMS_RADIUS.control,
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: FORMS_RADIUS.control,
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
            borderRadius: FORMS_RADIUS.pill,
          },
        },
      },
    },
  });
}
