import { Tabs } from "expo-router";
import React from "react";
import { StyleSheet, View } from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";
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
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: theme.tint,
        // A clearly lighter grey for inactive tabs in light mode so the active one stands out.
        tabBarInactiveTintColor: theme.scheme === "light" ? "#9AA5AE" : theme.tabIconDefault,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarStyle: {
          backgroundColor: theme.card,
          borderTopColor: theme.border,
        },
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="home" color={color as string} focused={focused} tint={theme.tint} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: "Library",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="bookmark" color={color as string} focused={focused} tint={theme.tint} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: "Admin",
          tabBarIcon: ({ color, focused }) => (
            <TabIcon name="admin-panel-settings" color={color as string} focused={focused} tint={theme.tint} />
          ),
        }}
      />

    </Tabs>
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
