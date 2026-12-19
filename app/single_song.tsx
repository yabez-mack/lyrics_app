import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Slider } from "@miblanchard/react-native-slider";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useKeepAwake } from "expo-keep-awake";
import { Stack } from "expo-router";
import { Fragment, useEffect, useRef, useState, type ComponentRef } from "react";
import {
  type GestureResponderEvent,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import YoutubeIframe from "react-native-youtube-iframe";

import { useAppTheme } from "@/hooks/useAppTheme";
import { addRecent, songId, useFavorites } from "@/lib/prefs";
import { getSongQueue } from "@/lib/songNav";

// Pixels moved every 40 ms while auto-scroll is on.
const SPEEDS = [
  { label: "Slow", px: 0.6 },
  { label: "Medium", px: 1.25 },
  { label: "Fast", px: 2.5 },
];

function prepare(raw: any) {
  const val = { ...raw };
  val.song = String(val.song ?? "").replace(/\\n/g, "\n");
  val.videoId = val.video_url ? String(val.video_url).split("?v=")[1]?.split("&")[0] : "";
  return val;
}

export default function SingleSong() {
  useKeepAwake(); // the screen stays on while you read or sing

  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { set: favorites, toggle: toggleFavorite } = useFavorites();
  const [song, setSong] = useState<any>(null);
  const [fontSize, setFontSize] = useState(24);
  const [playing, setPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const contentHeight = useRef(0);
  const viewHeight = useRef(0);

  const queue = getSongQueue();
  const index = song ? queue.findIndex((q) => songId(q) === songId(song)) : -1;
  const hasQueue = index >= 0;

  useEffect(() => {
    AsyncStorage.getItem("settings").then((data) => {
      if (data) setFontSize(Number(data));
    });
    AsyncStorage.getItem("song")
      .then((value) => {
        if (value === null) return;
        const raw = JSON.parse(value);
        setSong(prepare(raw));
        addRecent(raw);
      })
      .catch(() => {
        // Ignore unreadable saved data
      });
  }, []);

  const goTo = (delta: number) => {
    const target = queue[index + delta];
    if (!hasQueue || !target) return;
    AsyncStorage.setItem("song", JSON.stringify(target)).catch(() => {});
    addRecent(target);
    setPlaying(false);
    setSong(prepare(target));
    offset.current = 0;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  // Swipe left for the next song, right for the previous one.
  const touchStart = useRef({ x: 0, y: 0 });
  const onTouchStart = (e: GestureResponderEvent) => {
    touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  };
  const onTouchEnd = (e: GestureResponderEvent) => {
    const dx = e.nativeEvent.pageX - touchStart.current.x;
    const dy = e.nativeEvent.pageY - touchStart.current.y;
    if (Math.abs(dx) < 80 || Math.abs(dx) < Math.abs(dy) * 2) return; // not a clear sideways swipe
    goTo(dx < 0 ? 1 : -1);
  };

  // Auto-scroll
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      const max = contentHeight.current - viewHeight.current;
      if (offset.current >= max - 1) {
        setPlaying(false);
        return;
      }
      offset.current = Math.min(offset.current + SPEEDS[speedIdx].px, max);
      scrollRef.current?.scrollTo({ y: offset.current, animated: false });
    }, 40);
    return () => clearInterval(timer);
  }, [playing, speedIdx]);

  const changeFont = (size: number) => {
    setFontSize(size);
    AsyncStorage.setItem("settings", String(size));
  };

  if (!song) return null;
  const meta = [song.artist, song.album].filter(Boolean);
  const isFav = favorites.has(songId(song));

  const share = () =>
    Share.share({
      title: song.name,
      message: `${song.name}\n${meta.join(" · ")}\n\n${song.song}\n\n— Christian Lyrics`,
    }).catch(() => {});

  // Verse numbers ("1.", "2)") stand out.
  const lines = String(song.song).split("\n");

  return (
    <View style={{ flex: 1, backgroundColor: theme.safe_area }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <Stack.Screen
        options={{
          title: song.name,
          headerRight: () => (
            <View style={styles.headerButtons}>
              <Pressable hitSlop={8} onPress={() => toggleFavorite(song)} style={styles.headerButton}>
                <MaterialIcons
                  name={isFav ? "favorite" : "favorite-border"}
                  size={24}
                  color={isFav ? "#E5484D" : theme.text}
                />
              </Pressable>
              <Pressable hitSlop={8} onPress={share} style={styles.headerButton}>
                <MaterialIcons name="share" size={22} color={theme.text} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        scrollEventThrottle={16}
        onScroll={(e) => {
          offset.current = e.nativeEvent.contentOffset.y;
        }}
        onScrollBeginDrag={() => setPlaying(false)}
        onContentSizeChange={(_, h) => {
          contentHeight.current = h;
        }}
        onLayout={(e) => {
          viewHeight.current = e.nativeEvent.layout.height;
        }}
      >
        {/* Title block */}
        <View style={styles.header}>
          <View style={[styles.badge, { backgroundColor: theme.tint + "26" }]}>
            <Text style={[styles.badgeText, { color: theme.tint }]}>Song {song.serial_no}</Text>
          </View>
          <Text style={[styles.title, { color: theme.text }]}>{song.name}</Text>
          {meta.length > 0 && (
            <View style={styles.metaRow}>
              <MaterialIcons name="person" size={16} color={theme.secondary_text} />
              <Text style={[styles.meta, { color: theme.secondary_text }]}>{meta.join("  ·  ")}</Text>
            </View>
          )}
          {!!song.language && (
            <View style={styles.metaRow}>
              <MaterialIcons name="translate" size={16} color={theme.secondary_text} />
              <Text style={[styles.meta, { color: theme.secondary_text }]}>{song.language}</Text>
            </View>
          )}
        </View>

        <View style={[styles.divider, { backgroundColor: theme.border }]} />

        {/* Lyrics */}
        <Text
          selectable
          style={[styles.lyrics, { color: theme.text, fontSize, lineHeight: fontSize * 1.55 }]}
        >
          {lines.map((line, i) => {
            const m = line.match(/^(\s*\d+[.)])(.*)$/);
            return (
              <Fragment key={i}>
                {m ? (
                  <>
                    <Text style={{ color: theme.tint, fontWeight: "700" }}>{m[1]}</Text>
                    {m[2]}
                  </>
                ) : (
                  line
                )}
                {i < lines.length - 1 ? "\n" : ""}
              </Fragment>
            );
          })}
        </Text>

        {/* Video */}
        {!!song.videoId && (
          <View style={styles.video}>
            <Text style={[styles.sectionLabel, { color: theme.secondary_text }]}>Watch the song</Text>
            <View style={[styles.videoFrame, { borderColor: theme.border }]}>
              <YoutubeIframe height={210} play={false} videoId={song.videoId} />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Controls */}
      <View
        style={[
          styles.bar,
          {
            backgroundColor: theme.card,
            borderTopColor: theme.border,
            paddingBottom: insets.bottom + 10,
          },
        ]}
      >
        <View style={styles.controls}>
          <Pressable
            disabled={!hasQueue || index <= 0}
            onPress={() => goTo(-1)}
            style={[styles.round, { borderColor: theme.border, opacity: hasQueue && index > 0 ? 1 : 0.35 }]}
            accessibilityLabel="Previous song"
          >
            <MaterialIcons name="chevron-left" size={26} color={theme.text} />
          </Pressable>

          <View style={styles.centerControls}>
            <Pressable
              onPress={() => setPlaying((p) => !p)}
              style={[styles.play, { backgroundColor: theme.button }]}
              accessibilityLabel={playing ? "Stop auto-scroll" : "Start auto-scroll"}
            >
              <MaterialIcons name={playing ? "pause" : "play-arrow"} size={22} color="#fff" />
              <Text style={styles.playText}>{playing ? "Stop" : "Auto-scroll"}</Text>
            </Pressable>
            <Pressable
              onPress={() => setSpeedIdx((s) => (s + 1) % SPEEDS.length)}
              style={[styles.speed, { borderColor: theme.border }]}
              accessibilityLabel="Change auto-scroll speed"
            >
              <Text style={[styles.speedText, { color: theme.secondary_text }]}>
                {SPEEDS[speedIdx].label}
              </Text>
            </Pressable>
          </View>

          <Pressable
            disabled={!hasQueue || index >= queue.length - 1}
            onPress={() => goTo(1)}
            style={[
              styles.round,
              { borderColor: theme.border, opacity: hasQueue && index < queue.length - 1 ? 1 : 0.35 },
            ]}
            accessibilityLabel="Next song"
          >
            <MaterialIcons name="chevron-right" size={26} color={theme.text} />
          </Pressable>
        </View>

        <View style={styles.sizeRow}>
          <Text style={[styles.sizeSmall, { color: theme.secondary_text }]}>A</Text>
          <View style={{ flex: 1 }}>
            <Slider
              minimumValue={14}
              maximumValue={60}
              step={1}
              value={fontSize}
              onValueChange={(value) => changeFont(Math.round(Number(value)))}
              trackStyle={{ backgroundColor: theme.border, height: 4 }}
              minimumTrackTintColor={theme.tint}
              thumbTintColor={theme.tint}
            />
          </View>
          <Text style={[styles.sizeLarge, { color: theme.secondary_text }]}>A</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerButtons: { flexDirection: "row", alignItems: "center", gap: 4 },
  headerButton: { padding: 6 },
  content: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 40 },
  header: { gap: 8 },
  badge: { alignSelf: "flex-start", paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  badgeText: { fontSize: 13, fontWeight: "800", letterSpacing: 0.4 },
  title: { fontSize: 32, lineHeight: 40, fontWeight: "800" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  meta: { fontSize: 15, flexShrink: 1 },
  divider: { height: StyleSheet.hairlineWidth * 2, marginVertical: 22 },
  lyrics: { paddingBottom: 10 },
  video: { marginTop: 24 },
  sectionLabel: { fontSize: 12, fontWeight: "700", letterSpacing: 0.6, marginBottom: 10, textTransform: "uppercase" },
  videoFrame: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  bar: { paddingHorizontal: 18, paddingTop: 10, borderTopWidth: 1, gap: 6 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  centerControls: { flexDirection: "row", alignItems: "center", gap: 10 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  play: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 10,
    paddingLeft: 12,
    paddingRight: 16,
    borderRadius: 22,
  },
  playText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  speed: { paddingVertical: 9, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1 },
  speedText: { fontSize: 13, fontWeight: "600" },
  sizeRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  sizeSmall: { fontSize: 14, fontWeight: "700" },
  sizeLarge: { fontSize: 24, fontWeight: "700" },
});
