import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { usePreventRemove } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAppTheme } from "@/hooks/useAppTheme";

export type SongValues = {
  serial_no: string;
  name: string;
  artist: string;
  album: string;
  language: string;
  image: string;
  video_url: string;
  song: string;
};

export const EMPTY_SONG: SongValues = {
  serial_no: "",
  name: "",
  artist: "",
  album: "",
  language: "",
  image: "",
  video_url: "",
  song: "",
};

type Props = {
  title?: string;
  subtitle?: string;
  initial: SongValues;
  submitLabel: string;
  /** Return true when the song was saved. */
  onSubmit: (values: SongValues) => Promise<boolean>;
  /** Empty the form after a successful save (used when adding). */
  clearOnSuccess?: boolean;
  /** Show the song number but do not let it be changed (the server picks it). */
  lockSerialNo?: boolean;
  /** Ask before leaving the screen while there are unsaved changes. */
  warnOnLeave?: boolean;
};

export function SongForm({ title, subtitle, initial, submitLabel, onSubmit, clearOnSuccess, lockSerialNo, warnOnLeave }: Props) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<SongValues>(initial);
  const [saving, setSaving] = useState(false);
  const [baseline, setBaseline] = useState<SongValues>(initial);
  const [discarded, setDiscarded] = useState(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(baseline);

  usePreventRemove(!!warnOnLeave && dirty && !discarded, ({ repeat }) => {
    Alert.alert("Discard changes?", "You have unsaved changes on this song.", [
      { text: "Keep editing", style: "cancel" },
      {
        text: "Discard",
        style: "destructive",
        onPress: () => {
          setDiscarded(true);
          repeat();
        },
      },
    ]);
  });

  const set = (key: keyof SongValues) => (text: string) =>
    setValues((current) => ({ ...current, [key]: text }));

  const submit = async () => {
    if (!values.serial_no.trim()) return Alert.alert("Please Enter Song No.");
    if (!values.name.trim()) return Alert.alert("Please Enter Song Name");
    if (!values.song.trim()) return Alert.alert("Please Enter Song Lyrics");
    setSaving(true);
    const ok = await onSubmit(values);
    setSaving(false);
    if (ok && clearOnSuccess) setValues(initial);
    else if (ok) setBaseline(values);
  };

  const field = (
    key: keyof SongValues,
    label: string,
    extra: React.ComponentProps<typeof TextInput> = {},
    icon?: React.ComponentProps<typeof MaterialIcons>["name"]
  ) => {
    const locked = key === "serial_no" && !!lockSerialNo;
    return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: theme.secondary_text }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: locked ? theme.safe_area : theme.card, borderColor: theme.border },
          extra.multiline && styles.inputWrapMultiline,
        ]}
      >
        {icon && !extra.multiline && (
          <MaterialIcons name={icon} size={20} color={theme.icon} style={styles.inputIcon} />
        )}
        <TextInput
          value={values[key]}
          onChangeText={set(key)}
          placeholder={label}
          placeholderTextColor={theme.icon}
          style={[
            styles.input,
            { color: locked ? theme.secondary_text : theme.text },
            extra.multiline && styles.inputMultiline,
          ]}
          {...extra}
          editable={!locked}
        />
        {locked && <MaterialIcons name="lock" size={16} color={theme.icon} />}
      </View>
    </View>
    );
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.safe_area }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: 12, paddingBottom: insets.bottom + 40 },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {title && (
        <View style={styles.header}>
          <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          {subtitle && <Text style={[styles.subtitle, { color: theme.secondary_text }]}>{subtitle}</Text>}
        </View>
      )}

      <View style={styles.row}>
        <View style={{ flex: 1 }}>{field("serial_no", "Song No.", { keyboardType: "numeric", placeholder: "12" }, "tag")}</View>
        <View style={{ flex: 2 }}>{field("name", "Song name", {}, "music-note")}</View>
      </View>
      {field("artist", "Artist", {}, "person")}
      {field("album", "Album", {}, "album")}
      {field("language", "Language", {}, "translate")}
      {field("image", "Image URL", { autoCapitalize: "none", keyboardType: "url" }, "image")}
      {field("video_url", "Video URL (YouTube)", { autoCapitalize: "none", keyboardType: "url" }, "smart-display")}
      {field("song", "Lyrics", { multiline: true, textAlignVertical: "top" })}

      <View style={styles.buttons}>
        <Pressable
          onPress={() => setValues(initial)}
          disabled={saving}
          style={[styles.secondaryButton, { borderColor: theme.border }]}
        >
          <Text style={[styles.secondaryText, { color: theme.text }]}>Reset</Text>
        </Pressable>
        <Pressable
          onPress={submit}
          disabled={saving}
          style={[styles.primaryButton, { backgroundColor: theme.button, opacity: saving ? 0.7 : 1 }]}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryText}>{submitLabel}</Text>
          )}
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20 },
  header: { marginBottom: 20 },
  title: { fontSize: 28, fontWeight: "800" },
  subtitle: { fontSize: 14, marginTop: 4 },
  row: { flexDirection: "row", gap: 12 },
  field: { marginBottom: 14 },
  label: { fontSize: 12, fontWeight: "600", marginBottom: 6, marginLeft: 4, letterSpacing: 0.3 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  inputWrapMultiline: { alignItems: "flex-start", minHeight: 200, paddingVertical: 4 },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  inputMultiline: { minHeight: 190, lineHeight: 24 },
  buttons: { flexDirection: "row", gap: 12, marginTop: 8 },
  primaryButton: {
    flex: 2,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  secondaryButton: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryText: { fontSize: 16, fontWeight: "600" },
});
