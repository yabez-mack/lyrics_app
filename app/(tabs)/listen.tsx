import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Slider } from "@miblanchard/react-native-slider";
import { useFocusEffect } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { songImage } from "@/lib/image";
import { Alert } from "@/lib/alert";
import { EqualizerBars } from "@/components/EqualizerBars";
import { useAppTheme } from "@/hooks/useAppTheme";
import { usePullSongs } from "@/hooks/usePullSongs";
import { plainMessage } from "@/lib/api";
import { resolveAudio } from "@/lib/audio";
import {
  getPlayer,
  pauseAudio,
  playAudio,
  playNext,
  playPrevious,
  setAudioQueue,
  useNowPlaying,
  useSharedStatus,
} from "@/lib/audioStore";
import {
  chooseFolder,
  downloadSong,
  localUriFor,
  removeDownload,
  useDownloadProgress,
  useDownloads,
} from "@/lib/downloads";
import { useOnline } from "@/lib/network";
import { songId } from "@/lib/prefs";
import { loadCachedSongs } from "@/lib/songsStore";

type Theme = ReturnType<typeof useAppTheme>;

function fmt(sec: number) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  return `${Math.floor(sec / 60)}:${Math.floor(sec % 60)
    .toString()
    .padStart(2, "0")}`;
}

const img = songImage;

// "Listen" tab: a full player on top and every song that has audio below it.
export default function ListenScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const now = useNowPlaying();
  const status = useSharedStatus();

  const [songs, setSongs] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [query, setQuery] = useState("");
  const [dragging, setDragging] = useState<number | null>(null);
  const downloads = useDownloads();
  const [focused, setFocused] = useState(true);
  const online = useOnline(focused);
  const progress = useDownloadProgress();
  const { refreshControl, refreshButton } = usePullSongs(setSongs);

  // Reads the songs saved on the phone each time the tab is shown (no network call).
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      loadCachedSongs()
        .then((cached) => setSongs(cached?.data ?? []))
        .finally(() => setLoaded(true));
      return () => setFocused(false);
    }, []),
  );

  // Only songs that have an audio link.
  const withAudio = useMemo(
    () => songs.filter((s) => !!resolveAudio(s).url),
    [songs],
  );

  const savedCount = useMemo(
    () => withAudio.filter((s) => !!downloads.files[songId(s)]).length,
    [withAudio, downloads.files],
  );

  const q = query.trim().toLowerCase();
  const list = useMemo(() => {
    // Online: every song. Offline: only the ones saved on this phone.
    let base = online
      ? withAudio
      : withAudio.filter(
          (s) => !!downloads.files[songId(s)] && !!localUriFor(s),
        );
    if (!q) return base;
    return base.filter(
      (s) =>
        String(s.name ?? "")
          .toLowerCase()
          .includes(q) ||
        String(s.artist ?? "")
          .toLowerCase()
          .includes(q) ||
        String(s.serial_no ?? "") === q,
    );
  }, [withAudio, q, online, downloads.files]);

  // Next / previous walk the whole list (or the search results); songs that cannot play offline are skipped.
  useEffect(() => {
    setAudioQueue(q ? list : withAudio);
  }, [list, withAudio, q]);

  const currentId = now ? songId(now.song) : null;
  // What the big player shows: the song that is loaded, otherwise the first one in the list.
  const shown = now?.song ?? list[0] ?? null;
  const isLoadedSong = !!now;

  // The photo spins while playing and stops where it is when paused.
  const rotation = useSharedValue(0);
  useEffect(() => {
    if (status.playing) {
      rotation.value = withRepeat(
        withTiming(rotation.value + 360, {
          duration: 12000,
          easing: Easing.linear,
        }),
        -1,
        false,
      );
    } else {
      cancelAnimation(rotation);
    }
  }, [status.playing, rotation]);
  const spin = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const duration = isLoadedSong ? status.duration || 0 : 0;
  const position = dragging ?? (isLoadedSong ? (status.currentTime ?? 0) : 0);
  const loading =
    isLoadedSong &&
    online &&
    status.playing && // only while you actually want it to play; a paused player may still report "buffering"
    (!status.isLoaded || status.isBuffering);

  const toggle = () => {
    if (!shown) return;
    if (isLoadedSong && status.playing) return pauseAudio();
    const { url } = resolveAudio(shown);
    if (isLoadedSong && duration > 0 && status.currentTime >= duration - 0.25)
      getPlayer().seekTo(0);
    setAudioQueue(q ? list : withAudio);
    playAudio(url, shown);
  };
  const skip = (delta: number) => {
    if (!isLoadedSong) return;
    getPlayer().seekTo(
      Math.min(Math.max((status.currentTime ?? 0) + delta, 0), duration || 0),
    );
  };
  const saveOne = useCallback(async (song: any) => {
    try {
      await downloadSong(song);
    } catch (e: any) {
      Alert.alert(
        "Could not save song",
        plainMessage(e?.message, "Check your internet and try again."),
      );
    }
  }, []);
  const onDownloadPress = useCallback(
    async (song: any) => {
      if (localUriFor(song)) {
        Alert.alert(
          "Remove from phone?",
          `"${song.name}" will be deleted from your saved folder. You can download it again later.`,
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Remove",
              style: "destructive",
              onPress: () => removeDownload(song),
            },
          ],
        );
        return;
      }
      if (!downloads.dirUri) {
        if (!(await chooseFolder())) return;
      }
      saveOne(song);
    },
    [downloads.dirUri, saveOne],
  );
  const playSong = useCallback(
    (song: any) => {
      // Tapping the song that is already playing pauses it; tapping it again resumes.
      const player = getPlayer();
      if (player.playing && now && songId(now.song) === songId(song)) {
        pauseAudio();
        return;
      }
      setAudioQueue(q ? list : withAudio);
      playAudio(resolveAudio(song).url, song);
    },
    [list, withAudio, q, now],
  );

  // The player stays pinned at the top; only the song list scrolls under it.
  const playerCard = (
    <View
      style={[
        styles.player,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      {shown ? (
        <>
          <View style={styles.topRow}>
            <View style={styles.discWrap}>
              <Animated.View
                style={[styles.disc, { borderColor: theme.tint + "66" }, spin]}
              >
                <Image
                  source={img(shown)}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              </Animated.View>
              <View
                style={[
                  styles.hole,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.kicker, { color: theme.tint }]}>
                {isLoadedSong && status.playing
                  ? "NOW PLAYING"
                  : isLoadedSong
                    ? "PAUSED"
                    : "READY TO PLAY"}
              </Text>
              <Text
                numberOfLines={2}
                style={[styles.songTitle, { color: theme.text }]}
              >
                {shown.name}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.songMeta, { color: theme.secondary_text }]}
              >
                {[shown.artist, shown.album].filter(Boolean).join("  ·  ")}
              </Text>
            </View>
          </View>

          <Slider
            value={position}
            minimumValue={0}
            maximumValue={Math.max(duration, 1)}
            disabled={!isLoadedSong || !status.isLoaded || duration <= 0}
            onValueChange={(v) => setDragging(Array.isArray(v) ? v[0] : v)}
            onSlidingComplete={(v) => {
              const t = Array.isArray(v) ? v[0] : v;
              setDragging(null);
              getPlayer().seekTo(t);
            }}
            minimumTrackTintColor={theme.tint}
            maximumTrackTintColor={theme.border}
            thumbTintColor={theme.tint}
            containerStyle={styles.slider}
            trackStyle={{ height: 5, borderRadius: 3 }}
            thumbStyle={{ width: 16, height: 16, borderRadius: 8 }}
          />
          <View style={styles.times}>
            <Text style={[styles.time, { color: theme.secondary_text }]}>
              {fmt(position)}
            </Text>
            <Text style={[styles.time, { color: theme.secondary_text }]}>
              {duration > 0 ? fmt(duration) : "--:--"}
            </Text>
          </View>

          <View style={styles.controls}>
            <Pressable
              onPress={() => playPrevious()}
              hitSlop={8}
              style={styles.ctl}
              accessibilityLabel="Previous song"
            >
              <MaterialIcons
                name="skip-previous"
                size={32}
                color={theme.text}
              />
            </Pressable>
            <Pressable
              onPress={() => skip(-10)}
              hitSlop={8}
              style={styles.ctl}
              accessibilityLabel="Back 10 seconds"
            >
              <MaterialIcons name="replay-10" size={28} color={theme.icon} />
            </Pressable>
            <Pressable
              onPress={toggle}
              style={[styles.play, { backgroundColor: theme.button }]}
              accessibilityLabel={
                status.playing && isLoadedSong ? "Pause" : "Play"
              }
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <MaterialIcons
                  name={isLoadedSong && status.playing ? "pause" : "play-arrow"}
                  size={36}
                  color="#fff"
                />
              )}
            </Pressable>
            <Pressable
              onPress={() => skip(10)}
              hitSlop={8}
              style={styles.ctl}
              accessibilityLabel="Forward 10 seconds"
            >
              <MaterialIcons name="forward-10" size={28} color={theme.icon} />
            </Pressable>
            <Pressable
              onPress={() => playNext()}
              hitSlop={8}
              style={styles.ctl}
              accessibilityLabel="Next song"
            >
              <MaterialIcons name="skip-next" size={32} color={theme.text} />
            </Pressable>
          </View>
        </>
      ) : (
        <View style={styles.emptyPlayer}>
          <MaterialIcons name="headphones" size={44} color={theme.icon} />
        </View>
      )}
    </View>
  );

  const listHeader =
    withAudio.length > 0 ? (
      <View>
        {!online && (
          <View
            style={[
              styles.offlineBanner,
              { backgroundColor: "#E5484D1A", borderColor: "#E5484D55" },
            ]}
          >
            <MaterialIcons name="cloud-off" size={18} color="#E5484D" />
            <Text style={[styles.offlineBannerText, { color: theme.text }]}>
              You are offline. Showing songs saved on this phone.
            </Text>
          </View>
        )}
        <View style={styles.searchRow}>
          <View
            style={[
              styles.search,
              { backgroundColor: theme.search_box, borderColor: theme.border },
            ]}
          >
            <MaterialIcons name="search" size={20} color={theme.tint} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search songs with audio"
              placeholderTextColor={theme.secondary_text}
              style={[styles.searchInput, { color: theme.text }]}
              autoCorrect={false}
            />
            {!!query && (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <MaterialIcons name="close" size={18} color={theme.icon} />
              </Pressable>
            )}
          </View>
          {refreshButton}
        </View>
        <View style={styles.listLabelRow}>
          <Text
            style={[
              styles.listLabel,
              { color: theme.secondary_text, marginTop: 0, marginBottom: 0 },
            ]}
          >
            {list.length} {list.length === 1 ? "song" : "songs"}
          </Text>
          {savedCount > 0 && (
            <View style={styles.savedPill}>
              <MaterialIcons name="check-circle" size={14} color={theme.tint} />
              <Text style={[styles.filterText, { color: theme.tint }]}>
                {savedCount} saved on phone
              </Text>
            </View>
          )}
        </View>
      </View>
    ) : undefined;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.safe_area, paddingTop: insets.top + 6 },
      ]}
    >
      <View style={styles.headRow}>
        <Text style={[styles.heading, { color: theme.text }]}>Listen</Text>
      </View>
      {(!!shown || withAudio.length > 0) && (
        <View style={styles.playerWrap}>{playerCard}</View>
      )}
      <FlatList
        data={list}
        keyExtractor={(item, i) => songId(item) || String(i)}
        ListHeaderComponent={listHeader}
        renderItem={({ item }) => (
          <Row
            item={item}
            theme={theme}
            active={currentId === songId(item)}
            playing={status.playing}
            onPlay={playSong}
            saved={!!downloads.files[songId(item)]}
            busy={progress[songId(item)]}
            onDownload={onDownloadPress}
          />
        )}
        ItemSeparatorComponent={ListGap}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        style={{ flex: 1 }}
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
                name="library-music"
                size={42}
                color={theme.icon}
              />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {withAudio.length === 0
                  ? "No songs found"
                  : !online && savedCount === 0
                    ? "No saved songs yet"
                    : "No matching songs"}
              </Text>
              {withAudio.length === 0 && (
                <Text
                  style={[styles.emptyText, { color: theme.secondary_text }]}
                >
                  Songs appear here once they have an mp3.
                </Text>
              )}
              {withAudio.length > 0 && !online && savedCount === 0 && (
                <Text
                  style={[styles.emptyText, { color: theme.secondary_text }]}
                >
                  Connect to the internet and tap the download icon on a song to
                  keep it on your phone.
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
  onPlay,
  saved,
  busy,
  onDownload,
}: {
  item: any;
  theme: Theme;
  active: boolean;
  playing: boolean;
  onPlay: (song: any) => void;
  saved: boolean;
  busy: number | undefined;
  onDownload: (song: any) => void;
}) {
  return (
    <Pressable
      onPress={() => onPlay(item)}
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
      <Pressable
        onPress={() => onDownload(item)}
        hitSlop={6}
        disabled={busy !== undefined}
        style={styles.dl}
        accessibilityLabel={
          saved ? "Saved on phone. Tap to remove" : "Save on phone"
        }
      >
        {busy !== undefined ? (
          <ActivityIndicator size="small" color={theme.tint} />
        ) : (
          <MaterialIcons
            name={saved ? "check-circle" : "download-for-offline"}
            size={26}
            color={saved ? theme.tint : theme.icon}
          />
        )}
      </Pressable>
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

const DISC = 96;

const styles = StyleSheet.create({
  container: { flex: 1 },
  headRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    marginBottom: 10,
    marginTop: 2,
  },
  heading: { fontSize: 26, fontWeight: "800" },
  demoChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  demoText: { fontSize: 11.5, fontWeight: "700" },
  playerWrap: { paddingHorizontal: 16, marginBottom: 4 },
  player: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  topRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  discWrap: {
    width: DISC,
    height: DISC,
    alignItems: "center",
    justifyContent: "center",
  },
  disc: {
    width: DISC,
    height: DISC,
    borderRadius: DISC / 2,
    borderWidth: 3,
    overflow: "hidden",
  },
  hole: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
  kicker: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 3,
  },
  songTitle: { fontSize: 18, fontWeight: "800", lineHeight: 23 },
  songMeta: { fontSize: 13, marginTop: 3 },
  slider: { marginTop: 10, height: 28 },
  times: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -2,
  },
  time: { fontSize: 12, fontVariant: ["tabular-nums"] },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  ctl: {
    width: 44,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  play: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyPlayer: { height: 110, alignItems: "center", justifyContent: "center" },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    height: 44,
    flex: 1,
  },
  searchRow: { flexDirection: "row", gap: 8, marginTop: 12 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  listLabel: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    marginTop: 12,
    marginBottom: 8,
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
  dl: { width: 32, height: 36, alignItems: "center", justifyContent: "center" },
  offlineBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  offlineBannerText: { flex: 1, fontSize: 13, fontWeight: "600" },
  savedPill: { flexDirection: "row", alignItems: "center", gap: 4 },
  offline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 12,
  },
  offlineIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  offlineTitle: { fontSize: 14.5, fontWeight: "700" },
  offlineSub: { fontSize: 12, marginTop: 1 },
  offlineActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  chipBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 34,
  },
  chipBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  iconOnly: {
    width: 30,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  listLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 8,
  },
  filter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 10,
    height: 28,
  },
  filterText: { fontSize: 12, fontWeight: "700" },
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
