import { DarkTheme, DefaultTheme } from "expo-router";

import type { ThemeColors } from "./Colors";

/** React Navigation theme (headers, backgrounds) built from the chosen app theme. */
export function buildNavigationTheme(colors: ThemeColors, scheme: "light" | "dark") {
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.tint,
      background: colors.background,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.tint,
    },
  };
}
