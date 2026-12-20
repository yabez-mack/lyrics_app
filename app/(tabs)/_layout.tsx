import { Tabs, usePathname } from "expo-router";
import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { MiniPlayer, MINI_PLAYER_HEIGHT } from "@/components/MiniPlayer";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useAuth } from "@/lib/auth";
import { stopAudio, useNowPlaying } from "@/lib/audioStore";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";

/** Tab icon with a soft pill behind it when its tab is the active one. */
function TabIcon({
  name,
  color,
  focused,
  tint,
}: {
  name: React.ComponentProps<typeof MaterialIcons>["name"];
  color: string;
  focused: boolean;
  tint: string;
}) {
  return (
    <View style={[styles.pill, focused && { backgroundColor: tint + "26" }]}>
      <MaterialIcons name={name} size={26} color={color} />
    </View>
  );
}

export default function TabLayout() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const now = useNowPlaying();
  const pathname = usePathname();
  const { ready, isLoggedIn } = useAuth();
  // Listen and Watch are for logged-in people only; logging out also stops anything still playing.
  useEffect(() => {
    if (ready && !isLoggedIn) stopAudio();
  }, [ready, isLoggedIn]);
  // the Listen tab has its own big player, so the mini-player would be a duplicate there
  const showMini = isLoggedIn && !!now && pathname !== "/listen";
  const TAB_BAR = 62 + insets.bottom;
  return (
    <View style={{ flex: 1 }}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: theme.tint,
          // A clearly lighter grey for inactive tabs in light mode so the active one stands out.
          tabBarInactiveTintColor:
            theme.scheme === "light" ? "#9AA5AE" : theme.tabIconDefault,
          tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
          tabBarStyle: {
            backgroundColor: theme.card,
            borderTopColor: theme.border,
            height: TAB_BAR,
            paddingTop: 6,
            paddingBottom: insets.bottom + 4,
          },
          // leave room above the tab bar for the mini-player while a song is loaded
          sceneStyle: { paddingBottom: showMini ? MINI_PLAYER_HEIGHT : 0 },
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: "Home",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name="home"
                color={color as string}
                focused={focused}
                tint={theme.tint}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="listen"
          options={{
            href: isLoggedIn ? undefined : null,
            title: "Listen",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name="headphones"
                color={color as string}
                focused={focused}
                tint={theme.tint}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="watch"
          options={{
            href: isLoggedIn ? undefined : null,
            title: "Watch",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name="smart-display"
                color={color as string}
                focused={focused}
                tint={theme.tint}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="library"
          options={{
            title: "Library",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name="bookmark"
                color={color as string}
                focused={focused}
                tint={theme.tint}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="explore"
          options={{
            title: "Admin",
            tabBarIcon: ({ color, focused }) => (
              <TabIcon
                name="admin-panel-settings"
                color={color as string}
                focused={focused}
                tint={theme.tint}
              />
            ),
          }}
        />
      </Tabs>
      {showMini && (
        <View
          style={{ position: "absolute", left: 0, right: 0, bottom: TAB_BAR }}
        >
          <MiniPlayer />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    width: 56,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
