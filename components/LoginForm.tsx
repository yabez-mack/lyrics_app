import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrivacyLink } from "@/components/PrivacyLink";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useAuth } from "@/lib/auth";

/** Admin sign-in. Everyone else uses the app in view-only mode. */
export function LoginForm() {
  const theme = useAppTheme();
  const { login } = useAuth();
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    if (busy) return;
    if (!userName.trim()) return setError("Please enter your username.");
    if (!password) return setError("Please enter your password.");
    setError("");
    setBusy(true);
    const message = await login(userName, password);
    setBusy(false);
    if (message) setError(message);
  };

  const inputStyle = [
    styles.inputRow,
    { backgroundColor: theme.card, borderColor: theme.border },
  ];

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={[styles.iconCircle, { backgroundColor: theme.tint + "26" }]}>
            <MaterialIcons name="admin-panel-settings" size={36} color={theme.tint} />
          </View>
          <Text style={[styles.title, { color: theme.text }]}>Admin login</Text>
          <Text style={[styles.subtitle, { color: theme.secondary_text }]}>
            Log in to add and edit songs. Without logging in, the app is view-only.
          </Text>

          <View style={inputStyle}>
            <MaterialIcons name="person" size={20} color={theme.icon} />
            <TextInput
              value={userName}
              onChangeText={setUserName}
              placeholder="Username"
              placeholderTextColor={theme.icon}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              style={[styles.input, { color: theme.text }]}
            />
          </View>
          <View style={inputStyle}>
            <MaterialIcons name="lock" size={20} color={theme.icon} />
            <TextInput
              ref={passwordRef}
              value={password}
              onChangeText={setPassword}
              placeholder="Password"
              placeholderTextColor={theme.icon}
              secureTextEntry={!show}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="go"
              onSubmitEditing={submit}
              style={[styles.input, { color: theme.text }]}
            />
            <Pressable hitSlop={10} onPress={() => setShow((s) => !s)}>
              <MaterialIcons
                name={show ? "visibility-off" : "visibility"}
                size={20}
                color={theme.icon}
              />
            </Pressable>
          </View>

          {!!error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            onPress={submit}
            disabled={busy}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: theme.button, opacity: pressed || busy ? 0.8 : 1 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonText}>Log in</Text>
            )}
          </Pressable>
          <PrivacyLink />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: 24, paddingTop: 48, alignItems: "stretch" },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 16,
  },
  title: { fontSize: 28, fontWeight: "700", textAlign: "center" },
  subtitle: { fontSize: 15, textAlign: "center", marginTop: 8, marginBottom: 28, lineHeight: 21 },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 14 },
  error: { color: "#E5484D", fontSize: 14, marginBottom: 12, textAlign: "center" },
  button: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    marginTop: 6,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
