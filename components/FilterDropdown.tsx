import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
} from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";

type Props = {
  /** Shown on the button when nothing is selected, e.g. "Language". */
  label: string;
  /** Currently selected option, or null for "All". */
  value: string | null;
  options: string[];
  onChange: (value: string | null) => void;
};

export function FilterDropdown({ label, value, options, onChange }: Props) {
  const theme = useAppTheme();
  const [open, setOpen] = useState(false);
  const active = value !== null;

  const choose = (next: string | null) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[
          styles.button,
          {
            backgroundColor: theme.search_box,
            borderColor: active ? theme.tint : theme.border,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.buttonText,
            { color: active ? theme.tint : theme.secondary_text },
          ]}
        >
          {value ?? label}
        </Text>
        <MaterialIcons
          name="arrow-drop-down"
          size={24}
          color={active ? theme.tint : theme.secondary_text}
        />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: theme.card }]}
            onPress={() => {}}
          >
            <Text style={[styles.title, { color: theme.text }]}>{label}</Text>
            <FlatList
              data={[null, ...options]}
              keyExtractor={(item) => item ?? "__all__"}
              renderItem={({ item }) => {
                const selected = item === value;
                return (
                  <Pressable
                    onPress={() => choose(item)}
                    style={[
                      styles.row,
                      { borderBottomColor: theme.border },
                    ]}
                  >
                    <Text
                      style={[
                        styles.rowText,
                        {
                          color: selected ? theme.tint : theme.text,
                          fontWeight: selected ? "700" : "400",
                        },
                      ]}
                    >
                      {item ?? `All ${label.toLowerCase()}s`}
                    </Text>
                    {selected && (
                      <MaterialIcons name="check" size={20} color={theme.tint} />
                    )}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 40,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 20,
    borderWidth: 1,
  },
  buttonText: { flex: 1, fontSize: 14, fontWeight: "600" },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(11,21,34,0.55)",
    justifyContent: "center",
    padding: 28,
  },
  sheet: {
    maxHeight: "65%",
    borderRadius: 20,
    paddingTop: 16,
    paddingBottom: 8,
    overflow: "hidden",
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, fontSize: 16 },
});
