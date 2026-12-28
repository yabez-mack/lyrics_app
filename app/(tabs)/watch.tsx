import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import YoutubeIframe, {
  type YoutubeIframeRef,
} from "react-native-youtube-iframe";

import { songImage } from "@/lib/image";
import { EqualizerBars } from "@/components/EqualizerBars";
import { useAppTheme } from "@/hooks/useAppTheme";
import { usePullSongs } from "@/hooks/usePullSongs";
import { pauseAudio } from "@/lib/audioStore";
import { useOnline } from "@/lib/network";
import { songId } from "@/lib/prefs";
import { loadCachedSongs } from "@/lib/songsStore";
import { getYoutubeId } from "@/lib/youtube";

type Theme = ReturnType<typeof useAppTheme>;

// Loaded first so that the real video can be loaded (and autoplayed) when you press play.
const PLACEHOLDER_VIDEO = "M7lc1UVf-VE";

const img = songImage;

// "Watch" tab: YouTube player on top and every song that has a video below it.
// YouTube only allows its own visible player, so this plays while the app is open (no lock-screen controls).
export default function WatchScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [songs, setSongs] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const { refreshControl, refreshButton } = usePullSongs(setSongs);
  const [query, setQuery] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [play, setPlay] = useState(false);
  const [focused, setFocused] = useState(true);
  // After leaving the tab the YouTube page inside the player can get stuck, so load a fresh one each time you come back.
  const [playerKey, setPlayerKey] = useState(0);
  // A play command sent before the YouTube page has finished loading is lost, so wait for it.
  const [ready, setReady] = useState(false);
  const firstFocus = useRef(true);
  const started = useRef(false);
  const lastUserPause = useRef(0);
  // Android refuses to start the video that came with the page. A video that is loaded afterwards starts fine,
  // so the page first loads a placeholder and the real video is loaded the moment you press play.
  const [armed, setArmed] = useState(false);
  const online = useOnline(focused);
  const playerRef = useRef<YoutubeIframeRef>(null);
  const pauseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const videoIdRef = useRef<string | null>(null);
  // YouTube draws the title / share / "Watch on YouTube" over the first moments of every video.
  // We hide that by covering the player until a couple of seconds after the video starts playing.
  const [revealedId, setRevealedId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      // Coming back to the tab: load a fresh player now that the tab is visible.
      if (firstFocus.current) firstFocus.current = false;
      else {
        setRevealedId(null);
        setReady(false);
        started.current = false;
        setArmed(false);
        setPlayerKey((k) => k + 1);
      }
      loadCachedSongs()
        .then((cached) => setSongs(cached?.data ?? []))
        .finally(() => setLoaded(true));
      return () => {
        setFocused(false);
        lastUserPause.current = Date.now();
        setPlay(false); // stop the video when you leave this tab
        if (pauseTimer.current) clearTimeout(pauseTimer.current);
        pauseTimer.current = null;
        if (revealTimer.current) clearTimeout(revealTimer.current);
        revealTimer.current = null;
      };
    }, []),
  );

  const withVideo = useMemo(
    () => songs.filter((s) => !!getYoutubeId(s.video_url)),
    [songs],
  );
  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    if (!q) return withVideo;
    return withVideo.filter(
      (s) =>
        String(s.name ?? "")
          .toLowerCase()
          .includes(q) ||
        String(s.artist ?? "")
          .toLowerCase()
          .includes(q) ||
        String(s.serial_no ?? "") === q,
    );
  }, [withVideo, q]);

  // Show the first video in the player right away, without playing it.
  const current = useMemo(
    () =>
      withVideo.find((s) => songId(s) === currentId) ?? withVideo[0] ?? null,
    [withVideo, currentId],
  );
  const videoId = current ? getYoutubeId(current.video_url) : null;
  useEffect(() => {
    videoIdRef.current = videoId;
    started.current = false;
  }, [videoId]);

  const select = useCallback((song: any, autoplay = true) => {
    if (pauseTimer.current) clearTimeout(pauseTimer.current);
    if (revealTimer.current) clearTimeout(revealTimer.current);
    revealTimer.current = null;
    lastUserPause.current = 0;
    setArmed(true);
    setCurrentId(songId(song));
    setPlay(autoplay);
    if (autoplay) pauseAudio(); // never play the audio player and a video together
  }, []);

  // Next / previous walk the list you see (all videos, or the search results).
  const step = useCallback(
    (delta: 1 | -1) => {
      const source = list.length ? list : withVideo;
      if (!current || !source.length) return;
      const i = source.findIndex((s) => songId(s) === songId(current));
      const next = source[i + delta];
      if (next) select(next);
      else setPlay(false);
    },
    [list, withVideo, current, select],
  );

  const seekBy = useCallback(async (delta: number) => {
    // Seeking makes YouTube redraw its title / settings for a moment, so cover the player briefly.
    if (revealTimer.current) clearTimeout(revealTimer.current);
    setRevealedId(null);
    revealTimer.current = setTimeout(() => {
      revealTimer.current = null;
      setRevealedId(videoIdRef.current);
    }, 1600);
    try {
      const t = (await playerRef.current?.getCurrentTime()) ?? 0;
      playerRef.current?.seekTo(Math.max(0, t + delta), true);
    } catch {}
  }, []);

  // The player only reacts when the "play" value changes, so to be sure a video really stops
  // (even if "play" already says false) flip it on and straight back off.
  const forcePause = useCallback(() => {
    setPlay(true);
    setTimeout(() => setPlay(false), 60);
  }, []);

  const togglePlay = useCallback(() => {
    // A pending "paused" report from YouTube must not undo what you just pressed.
    if (pauseTimer.current) clearTimeout(pauseTimer.current);
    pauseTimer.current = null;
    if (play) {
      lastUserPause.current = Date.now();
      setPlay(false);
    } else {
      lastUserPause.current = 0;
      pauseAudio();
      setArmed(true);
      setPlay(true);
    }
  }, [play]);

  const onState = useCallback(
    (state: string) => {
      // YouTube briefly reports "paused" while seeking, buffering or switching between an ad and the song.
      // Only treat it as a real pause if nothing starts playing again within a moment.
      if (state === "playing" || state === "buffering") {
        if (pauseTimer.current) clearTimeout(pauseTimer.current);
        pauseTimer.current = null;
      }
      if (state === "playing" && Date.now() - lastUserPause.current < 2000) {
        // A "playing" report that was already on its way when you pressed pause: stop it again, don't restart.
        forcePause();
        return;
      }
      if (state === "playing") {
        started.current = true;
        setPlay(true);
        pauseAudio();
        const id = videoIdRef.current;
        if (id && !revealTimer.current) {
          revealTimer.current = setTimeout(() => {
            revealTimer.current = null;
            setRevealedId(id);
          }, 700);
        }
      }
      if (state === "paused") {
        if (pauseTimer.current) clearTimeout(pauseTimer.current);
        pauseTimer.current = setTimeout(() => {
          pauseTimer.current = null;
          setPlay(false);
        }, 1200);
      }
      if (state === "ended") {
        // Ads also report "ended". Only move on when a full-length song (not a short ad) has reached its end.
        Promise.all([
          playerRef.current?.getCurrentTime(),
          playerRef.current?.getDuration(),
        ])
          .then(([t, d]) => {
            if (d && d >= 60 && t != null && t >= d - 3) step(1);
          })
          .catch(() => {});
      }
    },
    [step, forcePause],
  );

  // Full-width 16:9 video, pinned above the list so it stays in view while you scroll.
  useEffect(
    () => () => {
      if (pauseTimer.current) clearTimeout(pauseTimer.current);
      if (revealTimer.current) clearTimeout(revealTimer.current);
    },
    [],
  );

  const playerWidth = width;
  const playerHeight = Math.round(width * 0.5625);

  const player = (
    <View style={{ backgroundColor: theme.card }}>
      {!online ? (
        <View
          style={[
            styles.offlineBox,
            { height: playerHeight, backgroundColor: "#000" },
          ]}
        >
          <MaterialIcons name="cloud-off" size={26} color="#E5484D" />
          <Text style={[styles.offlineTitle, { color: "#fff" }]}>
            You are offline
          </Text>
          <Text style={[styles.offlineText, { color: "#ffffffAA" }]}>
            Videos need the internet. Connect, or use the Listen tab for songs
            saved on your phone.
          </Text>
        </View>
      ) : videoId && focused ? (
        // touches on the video are ignored: use the controls below instead
        <View pointerEvents="none">
          <YoutubeIframe
            key={playerKey}
            ref={playerRef}
            height={playerHeight}
            width={playerWidth}
            play={play && focused && ready}
            onReady={() => setReady(true)}
            videoId={ready && armed ? videoId : PLACEHOLDER_VIDEO}
            onChangeState={onState}
            webViewProps={{ allowsFullscreenVideo: true }}
            initialPlayerParams={{
              controls: false,
              preventFullScreen: false,
              modestbranding: true,
              rel: false,
            }}
          />
          {revealedId !== videoId && (
            <View
              pointerEvents="none"
              style={[styles.cover, { height: playerHeight }]}
            >
              <Image
                source={{
                  uri: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
                }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              <View style={styles.coverScrim} />
              {!play && (
                <MaterialIcons
                  name="play-circle-filled"
                  size={64}
                  color="#ffffffDD"
                />
              )}
            </View>
          )}
        </View>
      ) : null}
      {current && (
        <View style={[styles.panel, { borderBottomColor: theme.border }]}>
          {/* 1. player controls */}
          <View
            style={[
              styles.controls,
              {
                backgroundColor: theme.tint + "14",
                borderColor: theme.tint + "33",
              },
            ]}
          >
            <Pressable
              onPress={() => step(-1)}
              hitSlop={6}
              style={[styles.ctl, { backgroundColor: theme.tint + "1F" }]}
              accessibilityLabel="Previous video"
            >
              <MaterialIcons
                name="skip-previous"
                size={22}
                color={theme.tint}
              />
            </Pressable>
            <Pressable
              onPress={() => seekBy(-10)}
              hitSlop={6}
              style={[styles.ctl, { backgroundColor: theme.tint + "1F" }]}
              accessibilityLabel="Back 10 seconds"
            >
              <MaterialIcons name="replay-10" size={22} color={theme.tint} />
            </Pressable>
            <Pressable
              onPress={togglePlay}
              style={[styles.ctlBig, { backgroundColor: theme.button }]}
              accessibilityLabel={play ? "Pause video" : "Play video"}
            >
              <MaterialIcons
                name={play ? "pause" : "play-arrow"}
                size={26}
                color="#fff"
              />
            </Pressable>
            <Pressable
              onPress={() => seekBy(10)}
              hitSlop={6}
              style={[styles.ctl, { backgroundColor: theme.tint + "1F" }]}
              accessibilityLabel="Forward 10 seconds"
            >
              <MaterialIcons name="forward-10" size={22} color={theme.tint} />
            </Pressable>
            <Pressable
              onPress={() => step(1)}
              hitSlop={6}
              style={[styles.ctl, { backgroundColor: theme.tint + "1F" }]}
              accessibilityLabel="Next video"
            >
              <MaterialIcons name="skip-next" size={22} color={theme.tint} />
            </Pressable>
          </View>
          {/* 2. song details below the controls */}
          <View style={styles.details}>
            <Text
              numberOfLines={1}
              style={[styles.title, { color: theme.text }]}
            >
              {current.name}
            </Text>
            <Text
              numberOfLines={1}
              style={[styles.meta, { color: theme.secondary_text }]}
            >
              {current.serial_no ? `#${current.serial_no}  ·  ` : ""}
              {current.artist}
            </Text>
          </View>
        </View>
      )}
    </View>
  );

  const searchBar = (
    <View style={[styles.pinned, { backgroundColor: theme.safe_area }]}>
      <View style={styles.searchRow}>
        <View
          style={[
            styles.search,
            { backgroundColor: theme.search_box, borderColor: theme.border },
          ]}
        >
          <MaterialIcons name="search" size={22} color={theme.tint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search video"
            placeholderTextColor={theme.secondary_text}
            style={[styles.searchInput, { color: theme.text }]}
            returnKeyType="search"
          />
          {!!query && (
            <Pressable onPress={() => setQuery("")} hitSlop={8}>
              <MaterialIcons name="close" size={20} color={theme.icon} />
            </Pressable>
          )}
        </View>
        {refreshButton}
      </View>
      <Text style={[styles.listLabel, { color: theme.secondary_text }]}>
        {list.length} {list.length === 1 ? "video" : "videos"}
      </Text>
    </View>
  );

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.safe_area, paddingTop: insets.top + 6 },
      ]}
    >
      <View style={styles.headRow}>
        <Text style={[styles.heading, { color: theme.text }]}>Watch</Text>
      </View>
      {player}
      {searchBar}
      <FlatList
        data={list}
        keyExtractor={(item, i) => songId(item) || String(i)}
        renderItem={({ item }) => (
          <Row
            item={item}
            theme={theme}
            active={!!current && songId(item) === songId(current)}
            playing={play && focused}
            onPress={(song: any) =>
              current && songId(song) === songId(current)
                ? togglePlay()
                : select(song)
            }
          />
        )}
        ItemSeparatorComponent={ListGap}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
        initialNumToRender={10}
        maxToRenderPerBatch={8}
        windowSize={7}
        removeClippedSubviews
        ListEmptyComponent={
          loaded ? (
            <View style={styles.empty}>
              <MaterialIcons
                name="smart-display"
                size={42}
                color={theme.icon}
              />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {withVideo.length === 0
                  ? "No songs found"
                  : "No matching videos"}
              </Text>
              {withVideo.length === 0 && (
                <Text
                  style={[styles.emptyText, { color: theme.secondary_text }]}
                >
                  Songs appear here once they have a YouTube link.
                </Text>
              )}
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const ListGap = () => <View style={{ height: 8 }} />;

const Row = memo(function Row({
  item,
  theme,
  active,
  playing,
  onPress,
}: {
  item: any;
  theme: Theme;
  active: boolean;
  playing: boolean;
  onPress: (song: any) => void;
}) {
  return (
    <Pressable
      onPress={() => onPress(item)}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: active ? theme.tint + "1A" : theme.card,
          borderColor: active ? theme.tint + "66" : theme.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Image
        source={img(item)}
        style={[styles.thumb, { borderColor: theme.tint + "44" }]}
      />
      <View style={{ flex: 1 }}>
        <Text
          numberOfLines={1}
          style={[styles.rowTitle, { color: theme.text }]}
        >
          {item.name}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.rowMeta, { color: theme.secondary_text }]}
        >
          {item.serial_no ? `#${item.serial_no}` : ""}
          {item.serial_no && item.artist ? "  ·  " : ""}
          {item.artist}
        </Text>
      </View>
      <View
        style={[
          styles.rowIcon,
          { backgroundColor: active ? theme.button : theme.tint + "1F" },
        ]}
      >
        {active && playing ? (
          <EqualizerBars playing />
        ) : (
          <MaterialIcons
            name="play-arrow"
            size={22}
            color={active ? "#fff" : theme.tint}
          />
        )}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  headRow: { paddingHorizontal: 18, marginBottom: 8, marginTop: 2 },
  heading: { fontSize: 26, fontWeight: "800" },
  panel: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    alignSelf: "stretch",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 32,
    borderWidth: 1,
  },
  details: { alignItems: "flex-start", marginTop: 6 },
  title: { fontSize: 17, fontWeight: "800", textAlign: "left" },
  meta: { fontSize: 12.5, marginTop: 1, textAlign: "left" },
  cover: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "#000",
    alignItems: "center",
    justifyContent: "center",
  },
  coverScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#00000055",
  },
  ctl: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  ctlBig: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  offlineBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 6,
  },
  offlineTitle: { fontSize: 16, fontWeight: "800" },
  offlineText: { fontSize: 13, textAlign: "center" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 42,
    flex: 1,
  },
  searchRow: { flexDirection: "row", gap: 8 },
  pinned: { paddingHorizontal: 16, paddingTop: 10 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  listLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginTop: 10,
    marginBottom: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  thumb: { width: 44, height: 44, borderRadius: 22, borderWidth: 2 },
  rowTitle: { fontSize: 15.5, fontWeight: "700" },
  rowMeta: { fontSize: 12.5, marginTop: 2 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  empty: {
    alignItems: "center",
    paddingTop: 40,
    paddingHorizontal: 24,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: "700" },
  emptyText: { fontSize: 13.5, textAlign: "center" },
});
