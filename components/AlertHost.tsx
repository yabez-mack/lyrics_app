import { MaterialIcons } from "@expo/vector-icons";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";
import { AlertButton, dismissAlert, useAlertRequest } from "@/lib/alert";

const DANGER = "#C0392B";

/** Draws the pop-ups raised with `Alert.alert` from lib/alert. Mounted once, in the root layout. */
export function AlertHost() {
  const theme = useAppTheme();
  const request = useAlertRequest();
  if (!request) return null;

  const { title, message, buttons } = request;
  const destructive = buttons.some((b) => b.style === "destructive") || /^delete\b/i.test(title);
  const icon = destructive ? "delete-outline" : /success/i.test(title) ? "check-circle-outline" : "info-outline";
  const accent = destructive ? DANGER : theme.tint;

  const press = (button?: AlertButton) => {
    dismissAlert();
    button?.onPress?.();
  };
  // The phone's back button answers "cancel", or closes a pop-up that only has one button.
  const onBack = () => {
    const cancel = buttons.find((b) => b.style === "cancel");
    if (cancel) press(cancel);
    else if (buttons.length === 1) press(buttons[0]);
  };

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onBack}>
      <View style={styles.backdrop}>
        <View
          style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
          accessibilityViewIsModal
        >
          <View style={[styles.icon, { backgroundColor: accent + "26" }]}>
            <MaterialIcons name={icon} size={28} color={accent} />
          </View>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {!!message && (
            <ScrollView style={styles.scroll}>
              <Text style={[styles.message, { color: theme.secondary_text }]}>{message}</Text>
            </ScrollView>
          )}
          <View style={styles.row}>
            {buttons.map((button) => {
              const quiet = button.style === "cancel";
              const fill = button.style === "destructive" || (destructive && !quiet) ? DANGER : theme.button;
              return (
                <Pressable
                  key={button.text}
                  accessibilityRole="button"
                  onPress={() => press(button)}
                  style={({ pressed }) => [
                    styles.button,
                    quiet ? { borderWidth: 1, borderColor: theme.border } : { backgroundColor: fill },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text style={[styles.buttonText, { color: quiet ? theme.text : "#fff" }]}>{button.text}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "center", padding: 28 },
  card: {
    width: "100%",
    maxWidth: 380,
    alignSelf: "center",
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    alignItems: "center",
  },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  title: { fontSize: 19, fontWeight: "700", textAlign: "center" },
  scroll: { maxHeight: 220, marginTop: 8, flexGrow: 0 },
  message: { fontSize: 15, lineHeight: 22, textAlign: "center" },
  row: { flexDirection: "row", gap: 12, marginTop: 20, alignSelf: "stretch" },
  button: { flex: 1, borderRadius: 999, paddingVertical: 13, alignItems: "center", justifyContent: "center" },
  buttonText: { fontSize: 15, fontWeight: "700" },
});
