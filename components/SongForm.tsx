import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { usePreventRemove } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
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
import { type PickedAudio, pickMp3 } from "@/lib/audioFile";

export type SongValues = {
  serial_no: string;
  name: string;
  artist: string;
  album: string;
  language: string;
  image: string;
  video_url: string;
  audio_url: string;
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
  audio_url: "",
  song: "",
};

type Props = {
  title?: string;
  subtitle?: string;
  initial: SongValues;
  submitLabel: string;
  /** Return true when the song was saved. */
  onSubmit: (
    values: SongValues,
    audioFile: PickedAudio | null,
    onProgress: (fraction: number) => void,
  ) => Promise<boolean>;
  /** Save what is typed on the phone as a draft under this key, so nothing is lost. */
  draftKey?: string;
  /** Empty the form after a successful save (used when adding). */
  clearOnSuccess?: boolean;
  /** Show the song number but do not let it be changed (the server picks it). */
  lockSerialNo?: boolean;
  /** Ask before leaving the screen while there are unsaved changes. */
  warnOnLeave?: boolean;
};

export function SongForm({
  title,
  subtitle,
  initial,
  submitLabel,
  onSubmit,
  clearOnSuccess,
  lockSerialNo,
  warnOnLeave,
  draftKey,
}: Props) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const [values, setValues] = useState<SongValues>(initial);
  const [saving, setSaving] = useState(false);
  const [baseline, setBaseline] = useState<SongValues>(initial);
  const [discarded, setDiscarded] = useState(false);
  const [audioFile, setAudioFile] = useState<PickedAudio | null>(null);
  const [picking, setPicking] = useState(false);
  const [progress, setProgress] = useState(0);
  const [restored, setRestored] = useState(false);
  const draftReady = useRef(!draftKey);
  const dirty =
    JSON.stringify(values) !== JSON.stringify(baseline) || !!audioFile;

  // Bring back a draft saved by an earlier visit (the song number always comes from the server).
  useEffect(() => {
    if (!draftKey) return;
    AsyncStorage.getItem(draftKey)
      .then((raw) => {
        if (!raw) return;
        const saved = {
          ...initial,
          ...JSON.parse(raw),
          serial_no: initial.serial_no,
        };
        if (JSON.stringify(saved) !== JSON.stringify(initial)) {
          setValues(saved);
          setRestored(true);
        }
      })
      .catch(() => {})
      .finally(() => {
        draftReady.current = true;
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  // Autosave the draft shortly after typing stops.
  useEffect(() => {
    if (!draftKey || !draftReady.current) return;
    const timer = setTimeout(() => {
      if (JSON.stringify(values) === JSON.stringify(initial)) {
        AsyncStorage.removeItem(draftKey).catch(() => {});
      } else {
        AsyncStorage.setItem(draftKey, JSON.stringify(values)).catch(() => {});
      }
    }, 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [values, draftKey]);

  const clearDraft = () => {
    if (draftKey) AsyncStorage.removeItem(draftKey).catch(() => {});
    setRestored(false);
  };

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

  const chooseAudio = async () => {
    setPicking(true);
    try {
      const file = await pickMp3();
      if (file) setAudioFile(file);
    } catch (e) {
      Alert.alert("Could not use that file", String((e as any)?.message ?? e));
    } finally {
      setPicking(false);
    }
  };

  const submit = async () => {
    if (!values.serial_no.trim()) return Alert.alert("Please Enter Song No.");
    if (!values.name.trim()) return Alert.alert("Please Enter Song Name");
    if (!values.song.trim()) return Alert.alert("Please Enter Song Lyrics");
    setSaving(true);
    setProgress(0);
    const ok = await onSubmit(values, audioFile, setProgress);
    setSaving(false);
    if (ok) {
      clearDraft();
      setAudioFile(null);
    }
    if (ok && clearOnSuccess) setValues(initial);
    else if (ok) setBaseline(values);
  };

  const field = (
    key: keyof SongValues,
    label: string,
    extra: React.ComponentProps<typeof TextInput> = {},
    icon?: React.ComponentProps<typeof MaterialIcons>["name"],
  ) => {
    const locked = key === "serial_no" && !!lockSerialNo;
    return (
      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.secondary_text }]}>
          {label}
        </Text>
        <View
          style={[
            styles.inputWrap,
            {
              backgroundColor: locked ? theme.safe_area : theme.card,
              borderColor: theme.border,
            },
            extra.multiline && styles.inputWrapMultiline,
          ]}
        >
          {icon && !extra.multiline && (
            <MaterialIcons
              name={icon}
              size={20}
              color={theme.icon}
              style={styles.inputIcon}
            />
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
      {(title || subtitle) && (
        <View style={styles.header}>
          {!!title && (
            <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
          )}
          {subtitle && (
            <Text style={[styles.subtitle, { color: theme.secondary_text }]}>
              {subtitle}
            </Text>
          )}
        </View>
      )}

      {restored && (
        <View
          style={[
            styles.banner,
            {
              backgroundColor: theme.tint + "22",
              borderColor: theme.tint + "55",
            },
          ]}
        >
          <MaterialIcons name="history" size={18} color={theme.tint} />
          <Text style={[styles.bannerText, { color: theme.text }]}>
            Your unsaved draft was restored.
          </Text>
          <Pressable
            hitSlop={8}
            onPress={() => {
              setValues(initial);
              clearDraft();
            }}
          >
            <Text
              style={{ color: theme.tint, fontWeight: "700", fontSize: 13 }}
            >
              Start over
            </Text>
          </Pressable>
        </View>
      )}

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          {field(
            "serial_no",
            "Song No.",
            { keyboardType: "numeric", placeholder: "12" },
            "tag",
          )}
        </View>
        <View style={{ flex: 2 }}>
          {field("name", "Song name", {}, "music-note")}
        </View>
      </View>
      {field("artist", "Artist", {}, "person")}
      {field("album", "Album", {}, "album")}
      {field("language", "Language", {}, "translate")}
      {field(
        "image",
        "Image URL",
        { autoCapitalize: "none", keyboardType: "url" },
        "image",
      )}
      {field(
        "video_url",
        "Video URL (YouTube)",
        { autoCapitalize: "none", keyboardType: "url" },
        "smart-display",
      )}
      {field(
        "audio_url",
        "Audio URL (mp3)",
        { autoCapitalize: "none", keyboardType: "url" },
        "headphones",
      )}
      <View style={styles.field}>
        <Text style={[styles.label, { color: theme.secondary_text }]}>
          Or upload an mp3 file
        </Text>
        <Pressable
          onPress={chooseAudio}
          disabled={picking || saving}
          style={[
            styles.inputWrap,
            {
              backgroundColor: theme.card,
              borderColor: theme.border,
              paddingVertical: 12,
            },
          ]}
        >
          <MaterialIcons
            name="headphones"
            size={20}
            color={theme.icon}
            style={styles.inputIcon}
          />
          <View style={{ flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{
                color: audioFile || values.audio_url ? theme.text : theme.icon,
                fontSize: 15,
              }}
            >
              {audioFile
                ? audioFile.name
                : values.audio_url
                  ? decodeURIComponent(
                      values.audio_url.split("/").pop() ?? "Current audio",
                    )
                  : "Choose an mp3 file"}
            </Text>
            {!!audioFile && (
              <Text style={{ color: theme.secondary_text, fontSize: 12 }}>
                {(audioFile.size / 1048576).toFixed(1)} MB · will upload on save
              </Text>
            )}
          </View>
          {picking ? (
            <ActivityIndicator color={theme.tint} />
          ) : (
            <MaterialIcons
              name={
                audioFile || values.audio_url ? "swap-horiz" : "upload-file"
              }
              size={22}
              color={theme.tint}
            />
          )}
        </Pressable>
        {!!audioFile && (
          <Pressable onPress={() => setAudioFile(null)} hitSlop={8}>
            <Text style={{ color: theme.tint, fontSize: 13, marginTop: 6 }}>
              Remove selected file
            </Text>
          </Pressable>
        )}
      </View>
      {field("song", "Lyrics", { multiline: true, textAlignVertical: "top" })}

      {saving && !!audioFile && (
        <View style={styles.progressWrap}>
          <View
            style={[styles.progressTrack, { backgroundColor: theme.border }]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.tint,
                  width: `${Math.round(progress * 100)}%`,
                },
              ]}
            />
          </View>
          <Text style={{ color: theme.secondary_text, fontSize: 12 }}>
            {progress >= 1
              ? "Upload finished, saving…"
              : `Uploading mp3… ${Math.round(progress * 100)}%`}
          </Text>
        </View>
      )}

      <View style={styles.buttons}>
        <Pressable
          onPress={() => {
            setValues(initial);
            clearDraft();
          }}
          disabled={saving}
          style={[styles.secondaryButton, { borderColor: theme.border }]}
        >
          <Text style={[styles.secondaryText, { color: theme.text }]}>
            Reset
          </Text>
        </Pressable>
        <Pressable
          onPress={submit}
          disabled={saving}
          style={[
            styles.primaryButton,
            { backgroundColor: theme.button, opacity: saving ? 0.7 : 1 },
          ]}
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
  label: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 6,
    marginLeft: 4,
    letterSpacing: 0.3,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  inputWrapMultiline: {
    alignItems: "flex-start",
    minHeight: 200,
    paddingVertical: 4,
  },
  inputIcon: { marginRight: 8 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10 },
  inputMultiline: { minHeight: 190, lineHeight: 24 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  bannerText: { flex: 1, fontSize: 13 },
  progressWrap: { gap: 6, marginTop: 4, marginBottom: 6 },
  progressTrack: { height: 6, borderRadius: 3, overflow: "hidden" },
  progressFill: { height: 6, borderRadius: 3 },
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
