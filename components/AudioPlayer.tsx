import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Slider } from "@miblanchard/react-native-slider";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import type { useAppTheme } from "@/hooks/useAppTheme";
import { getPlayer, pauseAudio, playAudio, useNowPlaying, useSharedStatus } from "@/lib/audioStore";
import { useOnline } from "@/lib/network";
import { songId } from "@/lib/prefs";

type Theme = ReturnType<typeof useAppTheme>;

function fmt(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function AudioPlayer({ url, theme, image, song }: { url: string; theme: Theme; image?: string; song: any }) {
  const player = getPlayer();
  const shared = useSharedStatus();
  const online = useOnline(false);
  const nowPlaying = useNowPlaying();
  const [dragging, setDragging] = useState<number | null>(null);

  // The shared player may be playing a different song; then this card just shows "ready".
  const isCurrent = !!nowPlaying && nowPlaying.url === url && songId(nowPlaying.song) === songId(song);
  const status = isCurrent
    ? shared
    : { playing: false, isLoaded: true, isBuffering: false, currentTime: 0, duration: 0 };

  // The photo spins while the song plays and stops where it is when paused.
  const rotation = useSharedValue(0);
  useEffect(() => {
    if (status.playing) {
      rotation.value = withRepeat(
        withTiming(rotation.value + 360, { duration: 9000, easing: Easing.linear }),
        -1,
        false,
      );
    } else {
      cancelAnimation(rotation);
    }
  }, [status.playing, rotation]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  const duration = status.duration || 0;
  const position = dragging ?? status.currentTime ?? 0;
  const loading = online && status.playing && (!status.isLoaded || status.isBuffering);

  const toggle = () => {
    if (isCurrent && status.playing) pauseAudio();
    else {
      if (isCurrent && duration > 0 && status.currentTime >= duration - 0.25) player.seekTo(0);
      playAudio(url, song);
    }
  };
  const skip = (delta: number) => {
    if (!isCurrent) return;
    player.seekTo(Math.min(Math.max((status.currentTime ?? 0) + delta, 0), duration || 0));
  };

  const icon = loading ? (
    <ActivityIndicator color="#fff" />
  ) : (
    <MaterialIcons name={status.playing ? "pause" : "play-arrow"} size={22} color="#fff" />
  );

  return (
    <View style={[styles.wrap, { backgroundColor: theme.card, borderColor: theme.border }]}>
      <View style={styles.top}>
        <Pressable onPress={toggle} disabled={!status.isLoaded} accessibilityLabel={status.playing ? "Pause" : "Play"}>
          <Animated.View style={[styles.disc, { borderColor: theme.tint + "66" }, spin]}>
            <Image
              source={image ? { uri: image } : require("../assets/images/user.png")}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
            <View style={styles.discShade} />
          </Animated.View>
          <View style={styles.discIcon} pointerEvents="none">
            {icon}
          </View>
        </Pressable>

        <View style={styles.right}>
          <Slider
            value={position}
            minimumValue={0}
            maximumValue={Math.max(duration, 1)}
            disabled={!isCurrent || !status.isLoaded || duration <= 0}
            onValueChange={(v) => setDragging(Array.isArray(v) ? v[0] : v)}
            onSlidingComplete={(v) => {
              const t = Array.isArray(v) ? v[0] : v;
              setDragging(null);
              if (isCurrent) player.seekTo(t);
            }}
            minimumTrackTintColor={theme.tint}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.tint}
            containerStyle={styles.slider}
            trackStyle={{ height: 4, borderRadius: 2 }}
            thumbStyle={{ width: 14, height: 14, borderRadius: 7 }}
          />
          <View style={styles.times}>
            <Text style={[styles.time, { color: theme.secondary_text }]}>{fmt(position)}</Text>
            <Text style={[styles.time, { color: theme.secondary_text }]}>{duration > 0 ? fmt(duration) : "--:--"}</Text>
          </View>
        </View>

        <View style={styles.skips}>
          <Pressable onPress={() => skip(-10)} hitSlop={8} style={styles.skip} accessibilityLabel="Back 10 seconds">
            <MaterialIcons name="replay-10" size={24} color={theme.icon} />
          </Pressable>
          <Pressable onPress={() => skip(10)} hitSlop={8} style={styles.skip} accessibilityLabel="Forward 10 seconds">
            <MaterialIcons name="forward-10" size={24} color={theme.icon} />
          </Pressable>
        </View>
      </View>

    </View>
  );
}

const DISC = 48;

const styles = StyleSheet.create({
  wrap: { borderRadius: 16, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 14 },
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, borderWidth: 2, overflow: "hidden" },
  discShade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.35)" },
  discIcon: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  right: { flex: 1 },
  slider: { height: 26 },
  times: { flexDirection: "row", justifyContent: "space-between", marginTop: -2 },
  time: { fontSize: 12, fontVariant: ["tabular-nums"] },
  skips: { flexDirection: "row", alignItems: "center" },
  skip: { width: 30, height: 34, alignItems: "center", justifyContent: "center" },
});
