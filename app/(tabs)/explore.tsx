import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Alert } from "@/lib/alert";
import { LoginForm } from "@/components/LoginForm";
import { NoAccess } from "@/components/NoAccess";
import { EMPTY_SONG, SongForm, type SongValues } from "@/components/SongForm";
import { useAppTheme } from "@/hooks/useAppTheme";
import { describeError, plainMessage, postJson, postJsonProgress } from "@/lib/api";
import type { PickedAudio } from "@/lib/audioFile";
import { useAuth } from "@/lib/auth";
import { refreshSongsCache } from "@/lib/songsStore";

// "Admin" tab: log in, then add songs. Logged-out users only see the login screen.
export default function AdminScreen() {
  const theme = useAppTheme();
  const { ready, isLoggedIn, canEdit, token, fullName, logout } = useAuth();

  // The server decides the number of a new song; the person cannot change it.
  const [nextNo, setNextNo] = useState<string | null>(null);
  const [noError, setNoError] = useState("");
  const allowed = ready && isLoggedIn && canEdit;

  const loadNextNo = useCallback(
    () =>
      postJson("get_latest_song_no", { token })
        .then((res) => {
          if (
            res?.status === "success" &&
            res.data !== undefined &&
            res.data !== null
          ) {
            setNextNo(String(res.data));
            setNoError("");
          } else {
            setNoError(plainMessage(res?.message, "Could not get the next song number."));
          }
        })
        .catch((e) =>
          setNoError(
            describeError(e, "Turn on your internet to add songs.")[1],
          ),
        ),
    [token],
  );

  useEffect(() => {
    if (allowed) loadNextNo();
  }, [allowed, loadNextNo]);

  if (!ready)
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  if (!isLoggedIn) return <LoginForm />;
  if (!canEdit) return <NoAccess />;

  const add = async (
    v: SongValues,
    audio: PickedAudio | null,
    onProgress: (fraction: number) => void,
  ) => {
    try {
      const payload = {
        token,
        name: v.name,
        song: v.song,
        serial_no: v.serial_no,
        artist: v.artist,
        image: v.image,
        index: v.serial_no,
        album: v.album,
        language: v.language,
        video_url: v.video_url,
        // A picked mp3 is sent in audio_url as base64; otherwise the typed link.
        audio_url: audio ? audio.base64 : v.audio_url.trim(),
      };
      const data = audio
        ? await postJsonProgress("add_song", payload, onProgress)
        : await postJson("add_song", payload);
      if (data.status === "success") {
        await refreshSongsCache(); // so the new song shows up on Home
        setNextNo(null); // form is rebuilt with the next number
        loadNextNo();
        Alert.alert("Song Added Successfully");
        return true;
      }
      Alert.alert(plainMessage(data.message, "Couldn't add the song. Please try again."));
    } catch (e) {
      Alert.alert(...describeError(e, "Turn on your internet to add songs."));
    }
    return false;
  };

  const confirmLogout = () =>
    Alert.alert("Log out", "You will go back to view-only mode.", [
      { text: "Cancel", style: "cancel" },
      { text: "Log out", style: "destructive", onPress: () => logout() },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <SafeAreaView
        edges={["top"]}
        style={{ backgroundColor: theme.background }}
      >
        <View style={[styles.bar, { borderBottomColor: theme.border }]}>
          <MaterialIcons name="verified-user" size={18} color={theme.tint} />
          <Text
            numberOfLines={1}
            style={[styles.who, { color: theme.secondary_text }]}
          >
            Logged in as {fullName}
          </Text>
          <Pressable hitSlop={8} onPress={confirmLogout} style={styles.logout}>
            <MaterialIcons name="logout" size={18} color={theme.tint} />
            <Text style={[styles.logoutText, { color: theme.tint }]}>
              Log out
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
      {nextNo === null ? (
        <View style={styles.center}>
          {noError ? (
            <>
              <Text style={[styles.errorText, { color: theme.secondary_text }]}>
                {noError}
              </Text>
              <Pressable
                onPress={() => {
                  setNoError("");
                  loadNextNo();
                }}
                style={[styles.retry, { backgroundColor: theme.button }]}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </>
          ) : (
            <>
              <ActivityIndicator color={theme.tint} />
              <Text style={[styles.errorText, { color: theme.secondary_text }]}>
                Getting the next song number…
              </Text>
            </>
          )}
        </View>
      ) : (
        <SongForm
          key={nextNo}
          title="Add Song"
          subtitle="New songs are saved to the server and downloaded to this phone."
          initial={{ ...EMPTY_SONG, serial_no: nextNo }}
          submitLabel="Add Song"
          lockSerialNo
          draftKey="song_draft_add"
          onSubmit={add}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  who: { flex: 1, fontSize: 14 },
  logout: { flexDirection: "row", alignItems: "center", gap: 4 },
  logoutText: { fontSize: 14, fontWeight: "600" },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
    padding: 28,
  },
  errorText: { fontSize: 15, textAlign: "center" },
  retry: { borderRadius: 14, paddingVertical: 12, paddingHorizontal: 30 },
  retryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
