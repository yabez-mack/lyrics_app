import { Linking, Pressable, StyleSheet, Text } from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";

const PRIVACY_URL = "https://sites.google.com/view/christian-lyrics-privacy-polic";

/** Opens the privacy policy in the browser. Google Play requires it inside the app. */
export function PrivacyLink() {
  const theme = useAppTheme();
  return (
    <Pressable
      hitSlop={8}
      accessibilityRole="link"
      onPress={() => Linking.openURL(PRIVACY_URL)}
      style={styles.link}
    >
      <Text style={[styles.text, { color: theme.tint }]}>Privacy policy</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: "center", paddingVertical: 12, marginTop: 12 },
  text: { fontSize: 14, fontWeight: "600" },
});
