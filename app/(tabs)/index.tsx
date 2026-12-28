import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Alert } from "@/lib/alert";
import { FilterDropdown } from "@/components/FilterDropdown";
import { SantaHat } from "@/components/SantaHat";
import { Separator, SongCard } from "@/components/SongCard";
import { useAppTheme } from "@/hooks/useAppTheme";
import { describeError, plainMessage, postJson } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { songId, useFavorites } from "@/lib/prefs";
import { setSongQueue } from "@/lib/songNav";
import {
  fetchSongsOnline,
  formatSavedAt,
  loadCachedSongs,
  saveCachedSongs,
} from "@/lib/songsStore";

// "Agape Song", "Agape songs" and "Agape Songs" are the same album: compare them in one normal form.
const norm = (value: any) =>
  String(value ?? "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/s$/, "");

/** One entry per distinct value (spelling variants merged), using the most common spelling. */
function optionsFor(list: any[], key: string): string[] {
  const groups = new Map<string, Map<string, number>>();
  for (const item of list) {
    const label = String(item?.[key] ?? "").trim();
    if (!label) continue;
    const k = norm(label);
    const spellings = groups.get(k) ?? new Map<string, number>();
    spellings.set(label, (spellings.get(label) ?? 0) + 1);
    groups.set(k, spellings);
  }
  return Array.from(groups.values())
    .map(
      (spellings) =>
        Array.from(spellings.entries()).sort((a, b) => b[1] - a[1])[0][0],
    )
    .sort((x, y) => x.localeCompare(y));
}

type Theme = ReturnType<typeof useAppTheme>;

export default function HomeScreen() {
  const theme = useAppTheme();
  const { canEdit, token } = useAuth();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [defaults, setDefault] = useState<any[]>([]);
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [artist, setArtist] = useState<string | null>(null);
  const [album, setAlbum] = useState<string | null>(null);
  const [showTop, setShowTop] = useState(false);
  const listRef = useRef<FlatList<any>>(null);
  const postsRef = useRef<any[]>([]);
  const hasData = useRef(false);
  const { set: favorites, toggle: toggleFavorite } = useFavorites();

  // Use the songs saved on the phone. Only call the server when nothing is saved yet
  // or when `force` is true (refresh button / pull down).
  const sync = useCallback(async (force = false) => {
    if (!force) {
      const cached = await loadCachedSongs();
      if (cached) {
        hasData.current = true;
        setDefault(cached.data);
        setSavedAt(cached.savedAt);
        setOffline(false);
        setLoading(false);
        return;
      }
    }
    try {
      const data = await fetchSongsOnline();
      const stamp = await saveCachedSongs(data);
      hasData.current = true;
      setDefault(data);
      setSavedAt(stamp);
      setOffline(false);
    } catch {
      // Keep whatever is already on screen (the saved copy, if any).
      setOffline(true);
    }
    setLoading(false);
  }, []);

  // Reads the saved copy each time the tab is shown (no network call once songs are saved).
  useFocusEffect(
    useCallback(() => {
      sync();
    }, [sync]),
  );

  const refresh = () => {
    setLoading(true);
    sync(true);
  };
  const pullRefresh = () => {
    setRefreshing(true);
    sync(true).finally(() => setRefreshing(false));
  };

  const open = useCallback(
    async (item: any, path: "/single_song" | "/edit_song") => {
      setSongQueue(postsRef.current);
      await AsyncStorage.setItem("song", JSON.stringify(item));
      router.push(path);
    },
    [router],
  );
  const onOpen = useCallback((item: any) => open(item, "/single_song"), [open]);
  const onEdit = useCallback((item: any) => open(item, "/edit_song"), [open]);

  const onDelete = useCallback(
    (item: any) => {
      Alert.alert(
        `Delete ${item.name}`,
        "Cannot be Recovered",
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "OK",
            onPress: () => {
              postJson("delete_song", { token, id: item.id })
                .then((data) => {
                  if (data.status === "success") {
                    setLoading(true);
                    sync(true);
                    Alert.alert("Deleted Successfully");
                  } else {
                    Alert.alert(plainMessage(data.message, "Couldn't delete the song. Please try again."));
                  }
                })
                .catch((e) =>
                  Alert.alert(
                    ...describeError(
                      e,
                      "Turn on your internet to delete songs.",
                    ),
                  ),
                );
            },
          },
        ],
        { cancelable: false },
      );
    },
    [sync, token],
  );

  const renderItem = useCallback(
    ({ item }: { item: any }) => (
      <SongCard
        item={item}
        theme={theme}
        canEdit={canEdit}
        isFav={favorites.has(songId(item))}
        onToggleFav={toggleFavorite}
        onOpen={onOpen}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    ),
    [theme, canEdit, favorites, toggleFavorite, onOpen, onEdit, onDelete],
  );

  const artists = useMemo(() => optionsFor(defaults, "artist"), [defaults]);
  const albums = useMemo(() => optionsFor(defaults, "album"), [defaults]);

  // Lower-cased text per song, built once, so searching 300+ songs (name, artist, lyrics) stays instant.
  const searchIndex = useMemo(
    () =>
      defaults.map((item: any) => ({
        item,
        name: String(item.name ?? "").toLowerCase(),
        hay: `${item.name ?? ""}\n${item.artist ?? ""}\n${String(item.song ?? "").replace(/\\n/g, " ")}`.toLowerCase(),
      })),
    [defaults],
  );

  // Search (name, song number, lyrics), artist and album all narrow one list.
  // Typing stays smooth: the list catches up a moment after the keys.
  const deferredQuery = useDeferredValue(query);
  const posts = useMemo(() => {
    const text = deferredQuery.trim().toLowerCase();
    const numeric = /^\d+$/.test(text);
    const artistKey = artist ? norm(artist) : null;
    const albumKey = album ? norm(album) : null;
    const rows = searchIndex.filter(({ item, name, hay }) => {
      if (artistKey && norm(item.artist) !== artistKey) return false;
      if (albumKey && norm(item.album) !== albumKey) return false;
      if (!text) return true;
      if (numeric)
        return (
          String(item.serial_no).trim().startsWith(text) || name.includes(text)
        );
      return hay.includes(text);
    });
    if (text) {
      // exact song number first, then name matches, then lyrics-only matches
      const rank = (r: (typeof rows)[number]) =>
        String(r.item.serial_no).trim() === text
          ? 0
          : r.name.includes(text)
            ? 1
            : 2;
      rows.sort((a, b) => rank(a) - rank(b));
    }
    return rows.map((r) => r.item);
  }, [searchIndex, deferredQuery, artist, album]);

  // The song page uses this list for its previous / next buttons (set when a song is opened).
  useEffect(() => {
    postsRef.current = posts;
  }, [posts]);

  const filtering = !!(query.trim() || artist || album);
  const empty = !loading && defaults.length === 0;

  return (
    <View
      style={[
        styles.screen,
        { backgroundColor: theme.safe_area, paddingTop: insets.top + 8 },
      ]}
    >
      {/* Brand header */}
      <View style={styles.brandRow}>
        <View style={styles.logo}>
          <Image
            source={
              theme.scheme === "dark"
                ? require("../../assets/images/logo-dark.png")
                : require("../../assets/images/splash-icon.png")
            }
            style={styles.logoImage}
          />
          {theme.themeId === "christmas" && <SantaHat size={52} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.brand, { color: theme.text }]}>
            Christian Lyrics
          </Text>
          <Text style={[styles.tagline, { color: theme.secondary_text }]}>
            {theme.tagline} {theme.themeId === "christmas" ? theme.emoji : ""}
          </Text>
        </View>
        <View style={styles.headerActions}>
          {defaults.length > 0 && (
            <Pressable
              onPress={refresh}
              disabled={loading}
              hitSlop={6}
              accessibilityLabel="Refresh songs"
              style={({ pressed }) => [
                styles.refreshButton,
                {
                  backgroundColor: theme.search_box,
                  borderColor: theme.border,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color={theme.tint} />
              ) : (
                <MaterialIcons name="refresh" size={22} color={theme.tint} />
              )}
            </Pressable>
          )}
        </View>
      </View>

      {/* Search */}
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
          placeholder="Search name, number or lyrics"
          placeholderTextColor={theme.icon}
          style={[styles.searchInput, { color: theme.text }]}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable hitSlop={10} onPress={() => setQuery("")}>
            <MaterialIcons name="close" size={20} color={theme.icon} />
          </Pressable>
        )}
      </View>

      {/* Filters */}
      <View style={styles.filters}>
        <FilterDropdown
          label="Artist"
          value={artist}
          options={artists}
          onChange={setArtist}
        />
        <FilterDropdown
          label="Album"
          value={album}
          options={albums}
          onChange={setAlbum}
        />
      </View>

      {defaults.length > 0 && (
        <View style={styles.statusRow}>
          <MaterialIcons
            name={offline ? "cloud-off" : "cloud-done"}
            size={16}
            color={offline ? theme.secondary_text : theme.tint}
          />
          <Text
            style={[styles.statusText, { color: theme.secondary_text }]}
            numberOfLines={2}
          >
            {offline
              ? `Couldn't refresh (offline) · showing songs saved ${savedAt ? formatSavedAt(savedAt) : ""}`
              : filtering
                ? `${posts.length} of ${defaults.length} songs`
                : `${defaults.length} songs saved offline${savedAt ? " · updated " + formatSavedAt(savedAt) : ""}`}
          </Text>
        </View>
      )}

      {empty ? (
        <View style={styles.emptyState}>
          <MaterialIcons
            name={offline ? "wifi-off" : "library-music"}
            size={64}
            color={theme.tint}
          />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            {offline ? "No internet connection" : "No songs found"}
          </Text>
          <Text style={[styles.emptyText, { color: theme.secondary_text }]}>
            {offline
              ? "Turn on your internet to download the songs. Once downloaded, they stay on your phone and work offline."
              : "Tap the button below to try again."}
          </Text>
          <Pressable
            style={[styles.retryButton, { backgroundColor: theme.button }]}
            onPress={refresh}
          >
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : loading && defaults.length === 0 ? (
        <View>
          <Text style={[styles.skelCaption, { color: theme.secondary_text }]}>
            Downloading songs…
          </Text>
          <SkeletonCards theme={theme} />
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={posts}
          scrollEventThrottle={100}
          onScroll={(e) => setShowTop(e.nativeEvent.contentOffset.y > 700)}
          keyExtractor={(item, index) => String(item.id ?? index)}
          initialNumToRender={10}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={40}
          windowSize={7}
          removeClippedSubviews
          onScrollBeginDrag={Keyboard.dismiss}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={Separator}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={pullRefresh}
              colors={[theme.tint]}
              tintColor={theme.tint}
              progressBackgroundColor={theme.card}
            />
          }
          ListEmptyComponent={
            <View style={[styles.emptyState, { paddingTop: 60 }]}>
              <MaterialIcons name="search-off" size={48} color={theme.icon} />
              <Text style={[styles.emptyText, { color: theme.secondary_text }]}>
                No songs match your search or filters.
              </Text>
            </View>
          }
          renderItem={renderItem}
        />
      )}

      {showTop && (
        <Pressable
          onPress={() =>
            listRef.current?.scrollToOffset({ offset: 0, animated: true })
          }
          accessibilityLabel="Back to top"
          style={[
            styles.topButton,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <MaterialIcons
            name="keyboard-arrow-up"
            size={26}
            color={theme.tint}
          />
        </Pressable>
      )}
    </View>
  );
}

function SkeletonCards({ theme }: { theme: Theme }) {
  const [pulse] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 700,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Animated.View style={{ opacity: pulse, paddingHorizontal: 16, gap: 10 }}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <View
          key={i}
          style={[
            styles.skelCard,
            { backgroundColor: theme.card, borderColor: theme.border },
          ]}
        >
          <View
            style={[styles.skelAvatar, { backgroundColor: theme.border }]}
          />
          <View style={{ flex: 1, gap: 9 }}>
            <View
              style={[
                styles.skelLine,
                { width: "70%", backgroundColor: theme.border },
              ]}
            />
            <View
              style={[
                styles.skelLine,
                { width: "45%", height: 10, backgroundColor: theme.border },
              ]}
            />
          </View>
        </View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  logo: { width: 52, height: 52 },
  logoImage: { width: 52, height: 52, resizeMode: "contain" },
  brand: { fontSize: 22, fontWeight: "800", letterSpacing: 0.3 },
  tagline: { fontSize: 13, marginTop: 1 },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 10,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },
  filters: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  topButton: {
    position: "absolute",
    right: 16,
    bottom: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  skelCaption: { fontSize: 13, marginHorizontal: 22, marginBottom: 10 },
  skelCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
  },
  skelAvatar: { width: 52, height: 52, borderRadius: 26 },
  skelLine: { height: 14, borderRadius: 7 },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginHorizontal: 22,
    marginBottom: 10,
    paddingRight: 4,
  },
  statusText: { fontSize: 12, flex: 1 },
  listContent: { paddingHorizontal: 16, paddingBottom: 20 },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingBottom: 80,
    gap: 12,
  },
  emptyTitle: { fontSize: 20, fontWeight: "700", marginTop: 8 },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
  retryButton: {
    marginTop: 10,
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 14,
  },
  retryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  refreshButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
