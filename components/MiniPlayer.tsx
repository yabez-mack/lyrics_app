import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useAppTheme } from "@/hooks/useAppTheme";
import { useOnline } from "@/lib/network";
import { pauseAudio, playAudio, stopAudio, useNowPlaying, useSharedStatus } from "@/lib/audioStore";

export const MINI_PLAYER_HEIGHT = 62;

/** Small "now playing" bar shown above the tab bar while a song is loaded. */
export function MiniPlayer() {
  const theme = useAppTheme();
  const router = useRouter();
  const now = useNowPlaying();
  const status = useSharedStatus();
  const online = useOnline(false);

  // The photo spins while the song plays and stops where it is when paused.
  const rotation = useSharedValue(0);
  useEffect(() => {
    if (status.playing) {
      rotation.value = withRepeat(withTiming(rotation.value + 360, { duration: 9000, easing: Easing.linear }), -1, false);
    } else {
      cancelAnimation(rotation);
    }
  }, [status.playing, rotation]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  if (!now) return null;

  const song = now.song ?? {};
  const progress = status.duration > 0 ? Math.min(status.currentTime / status.duration, 1) : 0;
  const loading = online && status.playing && (!status.isLoaded || status.isBuffering);

  const openSong = async () => {
    await AsyncStorage.setItem("song", JSON.stringify(song));
    router.push("/single_song");
  };

  return (
    <View style={[styles.wrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={[styles.progressTrack, { backgroundColor: theme.border }]}>
        <View style={[styles.progressFill, { backgroundColor: theme.tint, width: `${progress * 100}%` }]} />
      </View>
      <View style={styles.row}>
        <Pressable onPress={openSong} style={styles.info} accessibilityLabel="Open song">
          <Animated.Image
            source={song.image ? { uri: song.image } : require("../assets/images/user.png")}
            style={[styles.art, { borderColor: theme.tint + "55" }, spin]}
          />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={[styles.title, { color: theme.text }]}>
              {song.name ?? "Playing"}
            </Text>
            {!!song.artist && (
              <Text numberOfLines={1} style={[styles.artist, { color: theme.secondary_text }]}>
                {song.artist}
              </Text>
            )}
          </View>
        </Pressable>

        <Pressable
          onPress={() => (status.playing ? pauseAudio() : playAudio(now.url, now.song))}
          style={[styles.play, { backgroundColor: theme.button }]}
          accessibilityLabel={status.playing ? "Pause" : "Play"}
        >
          {loading ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <MaterialIcons name={status.playing ? "pause" : "play-arrow"} size={24} color="#fff" />
          )}
        </Pressable>
        <Pressable onPress={stopAudio} hitSlop={8} style={styles.close} accessibilityLabel="Close player">
          <MaterialIcons name="close" size={22} color={theme.icon} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: MINI_PLAYER_HEIGHT,
    borderTopWidth: 1,
    justifyContent: "center",
  },
  progressTrack: { position: "absolute", top: 0, left: 0, right: 0, height: 2 },
  progressFill: { height: 2 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 8 },
  info: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  art: { width: 40, height: 40, borderRadius: 20, borderWidth: 2 },
  title: { fontSize: 14.5, fontWeight: "700" },
  artist: { fontSize: 12 },
  play: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  close: { width: 30, height: 38, alignItems: "center", justifyContent: "center" },
});
