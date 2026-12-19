import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { THEME_META, type ThemeId } from "@/constants/Colors";
import { useAppTheme } from "@/hooks/useAppTheme";
import { setThemeId } from "@/lib/prefs";

const ORDER: ThemeId[] = ["default", "christmas"];

/** Bottom sheet to choose the app theme. Light / dark still follows the phone. */
export function ThemePicker({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const theme = useAppTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: theme.card }]} onPress={() => {}}>
          <Text style={[styles.title, { color: theme.text }]}>Choose a theme</Text>
          <Text style={[styles.hint, { color: theme.secondary_text }]}>
            Light or dark mode follows your phone.
          </Text>
          {ORDER.map((id) => {
            const meta = THEME_META[id];
            const selected = theme.themeId === id;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  setThemeId(id);
                  onClose();
                }}
                style={[
                  styles.option,
                  { borderColor: selected ? theme.tint : theme.border, backgroundColor: theme.background },
                ]}
              >
                <Text style={styles.emoji}>{meta.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: theme.text }]}>{meta.name}</Text>
                  <Text style={[styles.tag, { color: theme.secondary_text }]}>{meta.tagline}</Text>
                  <View style={styles.swatches}>
                    {meta.swatches.map((c) => (
                      <View key={c} style={[styles.swatch, { backgroundColor: c, borderColor: theme.border }]} />
                    ))}
                  </View>
                </View>
                {selected && <MaterialIcons name="check-circle" size={24} color={theme.tint} />}
              </Pressable>
            );
          })}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 34, gap: 12 },
  title: { fontSize: 20, fontWeight: "800" },
  hint: { fontSize: 13.5, marginBottom: 4 },
  option: { flexDirection: "row", alignItems: "center", gap: 14, padding: 14, borderRadius: 18, borderWidth: 2 },
  emoji: { fontSize: 34 },
  name: { fontSize: 17, fontWeight: "700" },
  tag: { fontSize: 13, marginTop: 1 },
  swatches: { flexDirection: "row", gap: 6, marginTop: 8 },
  swatch: { width: 22, height: 22, borderRadius: 11, borderWidth: 1 },
});
