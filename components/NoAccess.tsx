import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAppTheme } from "@/hooks/useAppTheme";
import { useAuth } from "@/lib/auth";

/** Shown to a logged-in user who does not have the songs module (id 2). */
export function NoAccess() {
  const theme = useAppTheme();
  const { fullName, refreshAccess, logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const refresh = async () => {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const error = await refreshAccess();
    setBusy(false);
    // On success with access, the Admin tab switches to the form by itself.
    setMessage(error ?? "Still no access. Ask your admin to give you access.");
  };

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <View style={styles.content}>
        <View style={[styles.iconCircle, { backgroundColor: "#E5A33B26" }]}>
          <MaterialIcons name="lock" size={36} color="#E5A33B" />
        </View>
        <Text style={[styles.title, { color: theme.text }]}>No access</Text>
        <Text style={[styles.body, { color: theme.secondary_text }]}>
          {fullName ? `${fullName}, you` : "You"} don&apos;t have access to add or edit songs.
          Please ask your admin to give you access, then tap Refresh.
        </Text>

        <Pressable
          onPress={refresh}
          disabled={busy}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: theme.button, opacity: pressed || busy ? 0.8 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <MaterialIcons name="refresh" size={20} color="#fff" />
              <Text style={styles.buttonText}>Refresh</Text>
            </>
          )}
        </Pressable>

        {!!message && (
          <Text style={[styles.message, { color: theme.secondary_text }]}>{message}</Text>
        )}

        <Pressable hitSlop={8} onPress={() => logout()} style={styles.logout}>
          <Text style={[styles.logoutText, { color: theme.tint }]}>Log out</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flex: 1, padding: 28, alignItems: "center", justifyContent: "center" },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  title: { fontSize: 26, fontWeight: "700" },
  body: { fontSize: 15, textAlign: "center", lineHeight: 22, marginTop: 10, marginBottom: 26 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 36,
    minWidth: 170,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  message: { fontSize: 14, textAlign: "center", marginTop: 16 },
  logout: { marginTop: 28 },
  logoutText: { fontSize: 15, fontWeight: "600" },
});
