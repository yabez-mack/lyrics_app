import { useMemo } from "react";

import { THEME_META, Themes } from "@/constants/Colors";
import { useColorScheme } from "@/hooks/useColorScheme";
import { useThemeId } from "@/lib/prefs";

/** The colours for the chosen theme (Default / Christmas) in the current light or dark mode. */
export function useAppTheme() {
  const scheme: "light" | "dark" = useColorScheme() === "dark" ? "dark" : "light";
  const themeId = useThemeId();
  return useMemo(
    () => ({ scheme, themeId, ...THEME_META[themeId], ...Themes[themeId][scheme] }),
    [scheme, themeId]
  );
}
