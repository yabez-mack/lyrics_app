import { Platform } from "react-native";
import { useFonts } from "expo-font";
import { Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useMemo, useState } from "react";

import { AlertHost } from "@/components/AlertHost";
import { AnimatedSplash } from "@/components/AnimatedSplash";
import { SnowOverlay } from "@/components/SnowOverlay";
import { buildNavigationTheme } from "@/constants/navigationTheme";
import { useAppTheme } from "@/hooks/useAppTheme";
import { AuthProvider } from "@/lib/auth";
import { useOnline } from "@/lib/network";

// Keep the native splash up until the animated splash has taken over.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const theme = useAppTheme();
  const navTheme = useMemo(
    () => buildNavigationTheme(theme, theme.scheme),
    [theme],
  );
  const [showSplash, setShowSplash] = useState(true);
  useOnline(true); // keeps the online / offline state fresh for the whole app
  const [loaded] = useFonts({
    SpaceMono: require("../assets/fonts/SpaceMono-Regular.ttf"),
  });

  if (!loaded) {
    return null;
  }

  return (
    <AuthProvider>
      <ThemeProvider value={navTheme}>
        <Stack
          // iOS draws a see-through header over the page by default, hiding the top of it,
          // and labels the back button with the route name "(tabs)".
          screenOptions={
            Platform.OS === "ios"
              ? {
                  headerTransparent: false,
                  headerBackButtonDisplayMode: "minimal",
                }
              : undefined
          }
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="+not-found" />
          <Stack.Screen name="edit_song" options={{ title: "Edit Song" }} />
          <Stack.Screen name="single_song" options={{ title: "Song" }} />
        </Stack>
        <StatusBar style="auto" />
        <AlertHost />
        {theme.themeId === "christmas" && (
          <SnowOverlay dark={theme.scheme === "dark"} />
        )}
        {showSplash && <AnimatedSplash onFinish={() => setShowSplash(false)} />}
      </ThemeProvider>
    </AuthProvider>
  );
}
