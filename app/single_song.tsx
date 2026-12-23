import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import * as Sharing from "expo-sharing";
import { captureRef } from "react-native-view-shot";
import { Stack } from "expo-router";
import {
  Fragment,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  Alert,
  Animated,
  BackHandler,
  type GestureResponderEvent,
  PixelRatio,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AudioPlayer } from "@/components/AudioPlayer";
import { CARD_WIDTH, ShareCard } from "@/components/ShareCard";
import { resolveAudio } from "@/lib/audio";
import { getYoutubeId } from "@/lib/youtube";
import YoutubeIframe from "react-native-youtube-iframe";

import { useAppTheme } from "@/hooks/useAppTheme";
import { addRecent, songId, useFavorites, useKeepScreenOn } from "@/lib/prefs";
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
  val.videoId = getYoutubeId(val.video_url);
  val.audio = resolveAudio(val);
  val.raw = raw;
  return val;
}

export default function SingleSong() {
  const theme = useAppTheme();
  const { width: screenWidth } = useWindowDimensions();
  // The video card is exactly 16:9, so the video fills it with no black bars.
  const videoHeight = Math.round(((screenWidth - 40 - 2) * 9) / 16);
  const insets = useSafeAreaInsets();
  const { set: favorites, toggle: toggleFavorite } = useFavorites();
  const [song, setSong] = useState<any>(null);
  const [fontSize, setFontSize] = useState(24);
  const [playing, setPlaying] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(1);
  const [stage, setStage] = useState(false); // big plain text for singing from the phone
  const [imgSharing, setImgSharing] = useState(false);
  const [keepOn, setKeepOn] = useKeepScreenOn();
  const cardHeight = useRef(0);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const fontRef = useRef(24);
  const pinch = useRef({ active: false, dist: 0, size: 24, ratio: 1 });
  // The lyrics are scaled by the phone's graphics (smooth) while pinching, then the real font size is set once on release.
  const [pinchScale] = useState(() => new Animated.Value(1));
  const [pinching, setPinching] = useState(false);

  // The screen stays on while you read or sing (you can turn this off; stage mode always keeps it on).
  useEffect(() => {
    if (!keepOn && !stage) return undefined;
    activateKeepAwakeAsync("song").catch(() => {});
    return () => {
      deactivateKeepAwake("song").catch(() => {});
    };
  }, [keepOn, stage]);

  // In stage mode the Back button returns to the normal song page instead of leaving it.
  useEffect(() => {
    if (!stage) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      setStage(false);
      return true;
    });
    return () => sub.remove();
  }, [stage]);

  // Drop the preview scale in the same frame the new font size appears, so there is no flash.
  useLayoutEffect(() => {
    pinchScale.setValue(1);
  }, [fontSize, pinchScale]);

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const contentHeight = useRef(0);
  const viewHeight = useRef(0);

  const queue = getSongQueue();
  const index = song ? queue.findIndex((q) => songId(q) === songId(song)) : -1;
  const hasQueue = index >= 0;

  useEffect(() => {
    AsyncStorage.getItem("settings").then((data) => {
      if (data) {
        fontRef.current = Number(data);
        setFontSize(Number(data));
      }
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
  // Touches that start on a slider (audio seek bar, font size) must never change the song.
  const touchStart = useRef({ x: 0, y: 0 });
  const blockSwipe = useRef(false);
  const fingerGap = (e: GestureResponderEvent) => {
    const [a, b] = e.nativeEvent.touches;
    return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
  };
  const onTouchStartCapture = (e: GestureResponderEvent) => {
    if (e.nativeEvent.touches.length >= 2) {
      // Two fingers: pinch to change the text size, never a song swipe.
      pinch.current = {
        active: true,
        dist: fingerGap(e) || 1,
        size: fontRef.current,
        ratio: 1,
      };
      setPinching(true);
      blockSwipe.current = true;
      setPlaying(false);
      return;
    }
    blockSwipe.current = false; // runs before the child's own onTouchStart
    touchStart.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
  };
  const onTouchMove = (e: GestureResponderEvent) => {
    if (!pinch.current.active || e.nativeEvent.touches.length < 2) return;
    const { size, dist } = pinch.current;
    const ratio = Math.max(14 / size, Math.min(60 / size, fingerGap(e) / dist));
    pinch.current.ratio = ratio;
    pinchScale.setValue(ratio);
  };
  const noSwipe = () => {
    blockSwipe.current = true;
  };
  const onTouchEnd = (e: GestureResponderEvent) => {
    if (pinch.current.active && e.nativeEvent.touches.length < 2) {
      const { size, ratio } = pinch.current;
      pinch.current.active = false;
      const next = Math.max(14, Math.min(60, Math.round(size * ratio)));
      fontRef.current = next;
      setFontSize(next);
      // Same size as before: nothing re-renders, so drop the preview scale here.
      if (next === size) pinchScale.setValue(1);
      setPinching(false);
      AsyncStorage.setItem("settings", String(next));
    }
    if (blockSwipe.current) return;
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

  if (!song) return null;
  const meta = [song.artist, song.album].filter(Boolean);
  const isFav = favorites.has(songId(song));

  const share = () =>
    Share.share({
      title: song.name,
      message: `${song.name}\n${meta.join(" · ")}\n\n${song.song}\n\n— Christian Lyrics`,
    }).catch(() => {});

  const shareImage = async () => {
    if (imgSharing) return;
    setImgSharing(true);
    try {
      await new Promise((r) => setTimeout(r, 400)); // let the whole card draw first
      // Long songs make a tall picture: keep it under ~6000 pixels so the phone can build it.
      const h = cardHeight.current || 1;
      const k = Math.min(PixelRatio.get(), 6000 / h);
      const uri = await captureRef(cardRef, {
        format: "png",
        quality: 1,
        result: "tmpfile",
        width: Math.round(CARD_WIDTH * k),
        height: Math.round(h * k),
      });
      if (!(await Sharing.isAvailableAsync()))
        throw new Error("Sharing is not available");
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: song.name,
      });
    } catch {
      Alert.alert("Could not make the image", "Please try again.");
    } finally {
      setImgSharing(false);
    }
  };

  // Stage mode: pure black in dark mode, the theme's own light background in light mode (so the dark text stays readable).
  const bg = stage
    ? theme.scheme === "dark"
      ? "#000000"
      : theme.background
    : theme.safe_area;
  const fg = theme.text;
  const accent = theme.tint;
  const lyricSize = stage ? Math.round(fontSize * 1.2) : fontSize;

  // Verse numbers ("1.", "2)") stand out.
  const lines = String(song.song).split("\n");

  return (
    <View
      style={{ flex: 1, backgroundColor: bg }}
      onTouchStartCapture={onTouchStartCapture}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <Stack.Screen
        options={{
          title: song.name,
          headerShown: !stage,
          headerRight: () => (
            <View style={styles.headerButtons}>
              <Pressable
                hitSlop={8}
                onPress={() => toggleFavorite(song)}
                style={styles.headerButton}
              >
                <MaterialIcons
                  name={isFav ? "favorite" : "favorite-border"}
                  size={24}
                  color={isFav ? "#E5484D" : theme.text}
                />
              </Pressable>
              <Pressable
                hitSlop={8}
                onPress={share}
                style={styles.headerButton}
              >
                <MaterialIcons name="share" size={22} color={theme.text} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView
        ref={scrollRef}
        scrollEnabled={!pinching}
        contentContainerStyle={[
          styles.content,
          stage && {
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 120,
          },
        ]}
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
        {stage && (
          <Text
            style={[styles.stageTitle, { color: accent }]}
            numberOfLines={2}
          >
            {song.name}
          </Text>
        )}
        {!stage && (
          <View style={styles.header}>
            <Text style={[styles.title, { color: theme.text }]}>
              {song.name}
            </Text>
            <Text style={[styles.meta, { color: theme.secondary_text }]}>
              <Text style={{ color: theme.tint, fontWeight: "800" }}>
                #{song.serial_no}
              </Text>
              {[...meta, song.language]
                .filter(Boolean)
                .map((x) => `  ·  ${x}`)
                .join("")}
            </Text>
            <View style={styles.chips}>
              <Chip
                icon="fullscreen"
                label="Stage"
                onPress={() => setStage(true)}
                theme={theme}
              />
              <Chip
                icon={keepOn ? "visibility" : "visibility-off"}
                label={keepOn ? "Screen on" : "Screen may sleep"}
                onPress={() => setKeepOn(!keepOn)}
                theme={theme}
                active={keepOn}
              />
              <Chip
                icon="image"
                label={imgSharing ? "Making…" : "Share image"}
                onPress={shareImage}
                theme={theme}
              />
            </View>
          </View>
        )}

        {!stage && (
          <View style={[styles.divider, { backgroundColor: theme.border }]} />
        )}

        {/* Lyrics */}
        <Animated.View
          style={{
            transform: [{ scale: pinchScale }],
            transformOrigin: "left top",
          }}
        >
          <Text
            style={[
              styles.lyrics,
              {
                color: fg,
                fontSize: lyricSize,
                lineHeight: lyricSize * 1.55,
                textAlign: stage ? "center" : "left",
              },
            ]}
          >
            {lines.map((line, i) => {
              const m = line.match(/^(\s*\d+[.)])(.*)$/);
              return (
                <Fragment key={i}>
                  {m ? (
                    <>
                      <Text style={{ color: accent, fontWeight: "700" }}>
                        {m[1]}
                      </Text>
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
        </Animated.View>

        {/* Audio */}
        {!stage && !!song.audio.url && (
          <View onTouchStart={noSwipe}>
            <AudioPlayer
              key={`${song.serial_no}-${song.audio.url}`}
              url={song.audio.url}
              theme={theme}
              image={song.image}
              song={song.raw}
            />
          </View>
        )}

        {/* Video */}
        {!stage && !!song.videoId && (
          <View style={styles.video}>
            <Text
              style={[styles.sectionLabel, { color: theme.secondary_text }]}
            >
              Watch the song
            </Text>
            <View style={[styles.videoFrame, { borderColor: theme.border }]}>
              <YoutubeIframe
                height={videoHeight}
                play={false}
                videoId={song.videoId}
              />
            </View>
          </View>
        )}
      </ScrollView>

      {/* Controls */}
      {!stage && (
        <View
          onTouchStart={noSwipe}
          style={[
            styles.bar,
            {
              backgroundColor: theme.card,
              borderTopColor: theme.border,
              paddingBottom: insets.bottom + 4,
            },
          ]}
        >
          <View style={styles.controls}>
            <Pressable
              disabled={!hasQueue || index <= 0}
              onPress={() => goTo(-1)}
              style={[
                styles.round,
                {
                  borderColor: theme.border,
                  opacity: hasQueue && index > 0 ? 1 : 0.35,
                },
              ]}
              accessibilityLabel="Previous song"
            >
              <MaterialIcons name="chevron-left" size={26} color={theme.text} />
            </Pressable>

            <View style={styles.centerControls}>
              <Pressable
                onPress={() => setPlaying((p) => !p)}
                style={[styles.play, { backgroundColor: theme.button }]}
                accessibilityLabel={
                  playing ? "Stop auto-scroll" : "Start auto-scroll"
                }
              >
                <MaterialIcons
                  name={playing ? "pause" : "play-arrow"}
                  size={22}
                  color="#fff"
                />
                <Text style={styles.playText}>
                  {playing ? "Stop" : "Auto-scroll"}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setSpeedIdx((s) => (s + 1) % SPEEDS.length)}
                style={[styles.speed, { borderColor: theme.border }]}
                accessibilityLabel="Change auto-scroll speed"
              >
                <Text
                  style={[styles.speedText, { color: theme.secondary_text }]}
                >
                  {SPEEDS[speedIdx].label}
                </Text>
              </Pressable>
            </View>

            <Pressable
              disabled={!hasQueue || index >= queue.length - 1}
              onPress={() => goTo(1)}
              style={[
                styles.round,
                {
                  borderColor: theme.border,
                  opacity: hasQueue && index < queue.length - 1 ? 1 : 0.35,
                },
              ]}
              accessibilityLabel="Next song"
            >
              <MaterialIcons
                name="chevron-right"
                size={26}
                color={theme.text}
              />
            </Pressable>
          </View>
        </View>
      )}

      {/* Stage mode: only the lyrics, with a small floating bar */}
      {stage && (
        <View
          onTouchStart={noSwipe}
          style={[
            styles.stageBar,
            {
              bottom: insets.bottom + 16,
              backgroundColor: theme.card,
              borderColor: theme.border,
            },
          ]}
        >
          <Pressable
            onPress={() => setStage(false)}
            style={styles.stageBtn}
            accessibilityLabel="Leave stage mode"
          >
            <MaterialIcons name="close" size={24} color={theme.text} />
          </Pressable>
          <Pressable
            disabled={!hasQueue || index <= 0}
            onPress={() => goTo(-1)}
            style={[
              styles.stageBtn,
              { opacity: hasQueue && index > 0 ? 1 : 0.3 },
            ]}
            accessibilityLabel="Previous song"
          >
            <MaterialIcons name="chevron-left" size={26} color={theme.text} />
          </Pressable>
          <Pressable
            onPress={() => setPlaying((p) => !p)}
            style={[
              styles.stageBtn,
              styles.stagePlay,
              { backgroundColor: theme.button },
            ]}
            accessibilityLabel={
              playing ? "Stop auto-scroll" : "Start auto-scroll"
            }
          >
            <MaterialIcons
              name={playing ? "pause" : "play-arrow"}
              size={28}
              color="#fff"
            />
          </Pressable>
          <Pressable
            disabled={!hasQueue || index >= queue.length - 1}
            onPress={() => goTo(1)}
            style={[
              styles.stageBtn,
              { opacity: hasQueue && index < queue.length - 1 ? 1 : 0.3 },
            ]}
            accessibilityLabel="Next song"
          >
            <MaterialIcons name="chevron-right" size={26} color={theme.text} />
          </Pressable>
          <Pressable
            onPress={() => setSpeedIdx((x) => (x + 1) % SPEEDS.length)}
            style={styles.stageSpeed}
            accessibilityLabel="Change auto-scroll speed"
          >
            <Text
              style={[styles.stageSpeedText, { color: theme.secondary_text }]}
            >
              {SPEEDS[speedIdx].label}
            </Text>
          </Pressable>
        </View>
      )}

      {/* Off-screen card that is photographed when sharing as an image */}
      {imgSharing && (
        <View
          ref={cardRef}
          collapsable={false}
          pointerEvents="none"
          style={styles.offscreen}
        >
          <ShareCard
            name={song.name}
            meta={[...meta, song.language].filter(Boolean).join("  ·  ")}
            lyrics={song.song}
            theme={theme}
            onHeight={(h) => {
              cardHeight.current = h;
            }}
          />
        </View>
      )}
    </View>
  );
}

function Chip({
  icon,
  label,
  onPress,
  theme,
  active,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>["name"];
  label: string;
  onPress: () => void;
  theme: ReturnType<typeof useAppTheme>;
  active?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          opacity: pressed ? 0.6 : 1,
          borderColor: active ? theme.tint : theme.border,
          backgroundColor: active ? theme.tint + "1F" : "transparent",
        },
      ]}
    >
      <MaterialIcons
        name={icon}
        size={16}
        color={active ? theme.tint : theme.secondary_text}
      />
      <Text
        style={[
          styles.chipText,
          { color: active ? theme.tint : theme.secondary_text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  chipText: { fontSize: 12, fontWeight: "600" },
  stageTitle: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 18,
    opacity: 0.9,
  },
  stageBar: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 32,
    borderWidth: 1,
  },
  stageBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  stagePlay: {},
  stageSpeed: { paddingHorizontal: 10, paddingVertical: 8 },
  stageSpeedText: { color: "#ddd", fontSize: 13, fontWeight: "600" },
  offscreen: { position: "absolute", left: -2000, top: 0 },
  headerButtons: { flexDirection: "row", alignItems: "center", gap: 4 },
  headerButton: { padding: 6 },
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 40 },
  header: { gap: 6 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
  },
  badgeText: { fontSize: 13, fontWeight: "800", letterSpacing: 0.4 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "800" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  meta: { fontSize: 14, lineHeight: 20 },
  divider: { height: StyleSheet.hairlineWidth * 2, marginVertical: 10 },
  lyrics: { paddingBottom: 10 },
  video: { marginTop: 24 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    marginBottom: 10,
    textTransform: "uppercase",
  },
  videoFrame: { borderRadius: 16, overflow: "hidden", borderWidth: 1 },
  bar: { paddingHorizontal: 16, paddingTop: 6, borderTopWidth: 1, gap: 0 },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  centerControls: { flexDirection: "row", alignItems: "center", gap: 10 },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  play: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    paddingLeft: 12,
    paddingRight: 16,
    borderRadius: 22,
  },
  playText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  speed: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  speedText: { fontSize: 13, fontWeight: "600" },
});
