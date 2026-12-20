import { StyleSheet, Text, View } from "react-native";

import type { ThemeColors } from "@/constants/Colors";

export const CARD_WIDTH = 360;

type Props = {
  name: string;
  meta: string;
  lyrics: string;
  theme: ThemeColors;
  /** Called with the finished height of the card, so the picture can be sized to fit. */
  onHeight?: (height: number) => void;
};

/** A picture of a song (title, singer and all the lyrics) that gets shared as an image. */
export function ShareCard({ name, meta, lyrics, theme, onHeight }: Props) {
  const text = lyrics.replace(/\n{3,}/g, "\n\n").trim();

  return (
    <View
      style={[styles.card, { backgroundColor: theme.background }]}
      onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}
    >
      <View style={[styles.accent, { backgroundColor: theme.tint }]} />
      <Text style={[styles.name, { color: theme.text }]}>{name}</Text>
      {!!meta && (
        <Text style={[styles.meta, { color: theme.tint }]}>{meta}</Text>
      )}
      <View style={[styles.rule, { backgroundColor: theme.border }]} />
      <Text style={[styles.lyrics, { color: theme.text }]}>{text}</Text>
      <View style={[styles.rule, { backgroundColor: theme.border }]} />
      <Text style={[styles.brand, { color: theme.secondary_text }]}>
        Christian Lyrics
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: CARD_WIDTH, padding: 24, paddingTop: 20 },
  accent: { height: 4, width: 48, borderRadius: 2, marginBottom: 16 },
  name: { fontSize: 26, fontWeight: "800", lineHeight: 32 },
  meta: { fontSize: 14, fontWeight: "600", marginTop: 6 },
  rule: { height: 1, marginVertical: 16 },
  lyrics: { fontSize: 16, lineHeight: 25 },
  brand: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textAlign: "center",
  },
});
