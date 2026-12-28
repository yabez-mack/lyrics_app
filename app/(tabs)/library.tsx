import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrivacyLink } from "@/components/PrivacyLink";
import { Separator, SongCard } from "@/components/SongCard";
import { ThemePicker } from "@/components/ThemePicker";
import { useAppTheme } from "@/hooks/useAppTheme";
import { useAuth } from "@/lib/auth";
import { songId, useFavorites, useRecents } from "@/lib/prefs";
import { setSongQueue } from "@/lib/songNav";
import { loadCachedSongs } from "@/lib/songsStore";

type Section = "fav" | "recent";

// "Library" tab: the songs you marked as favorites and the ones you opened recently.
export default function LibraryScreen() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { canEdit } = useAuth();
  const { ids: favoriteIds, set: favorites, toggle: toggleFavorite } = useFavorites();
  const recents = useRecents();

  const [songs, setSongs] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [section, setSection] = useState<Section>("fav");
  const [pickerOpen, setPickerOpen] = useState(false);
  const listRef = useRef<any[]>([]);

  // Reads the songs saved on the phone each time the tab is shown (no network call).
  useFocusEffect(
    useCallback(() => {
      loadCachedSongs()
        .then((cached) => setSongs(cached?.data ?? []))
        .finally(() => setLoaded(true));
    }, [])
  );

  const byId = useMemo(() => new Map(songs.map((s) => [songId(s), s])), [songs]);
  const pick = useCallback(
    (ids: string[]) => ids.map((id) => byId.get(id)).filter(Boolean) as any[],
    [byId]
  );
  const favList = useMemo(() => pick(favoriteIds), [pick, favoriteIds]);
  const recentList = useMemo(() => pick(recents), [pick, recents]);
  const list = section === "fav" ? favList : recentList;

  // The song page uses this order for its previous / next buttons.
  useEffect(() => {
    listRef.current = list;
  }, [list]);

  const open = useCallback(
    async (item: any, path: "/single_song" | "/edit_song") => {
      setSongQueue(listRef.current);
      await AsyncStorage.setItem("song", JSON.stringify(item));
      router.push(path);
    },
    [router]
  );
  const onOpen = useCallback((item: any) => open(item, "/single_song"), [open]);
  const onEdit = useCallback((item: any) => open(item, "/edit_song"), [open]);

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
      />
    ),
    [theme, canEdit, favorites, toggleFavorite, onOpen, onEdit]
  );

  const tabs: { key: Section; label: string; count: number }[] = [
    { key: "fav", label: "Favorites", count: favList.length },
    { key: "recent", label: "Recent", count: recentList.length },
  ];

  const noSongsYet = loaded && songs.length === 0;

  return (
    <View style={[styles.screen, { backgroundColor: theme.safe_area, paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: theme.text }]}>My Library</Text>
          <Text style={[styles.subtitle, { color: theme.secondary_text }]}>
            Your favorite and recently opened songs
          </Text>
        </View>
        <Pressable
          onPress={() => setPickerOpen(true)}
          accessibilityLabel="Change theme"
          style={[styles.themeButton, { backgroundColor: theme.search_box, borderColor: theme.border }]}
        >
          <MaterialIcons name="palette" size={22} color={theme.tint} />
        </Pressable>
      </View>
      <ThemePicker visible={pickerOpen} onClose={() => setPickerOpen(false)} />

      <View style={[styles.segment, { backgroundColor: theme.search_box, borderColor: theme.border }]}>
        {tabs.map((t) => {
          const active = section === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setSection(t.key)}
              style={[styles.segmentButton, active && { backgroundColor: theme.button }]}
            >
              <MaterialIcons
                name={t.key === "fav" ? "favorite" : "history"}
                size={17}
                color={active ? "#fff" : theme.secondary_text}
              />
              <Text style={[styles.segmentText, { color: active ? "#fff" : theme.secondary_text }]}>
                {t.label}
                {t.count > 0 ? `  ${t.count}` : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={list}
        keyExtractor={(item, index) => String(item.id ?? index)}
        renderItem={renderItem}
        ItemSeparatorComponent={Separator}
        ListFooterComponent={<PrivacyLink />}
        ListFooterComponentStyle={styles.footer}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          loaded ? (
            <View style={styles.empty}>
              <MaterialIcons
                name={noSongsYet ? "cloud-download" : section === "fav" ? "favorite-border" : "history"}
                size={52}
                color={theme.icon}
              />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                {noSongsYet
                  ? "No songs saved yet"
                  : section === "fav"
                    ? "No favorites yet"
                    : "Nothing opened yet"}
              </Text>
              <Text style={[styles.emptyText, { color: theme.secondary_text }]}>
                {noSongsYet
                  ? "Open the Home tab with internet on to download the songs."
                  : section === "fav"
                    ? "Tap the heart on any song to keep it here."
                    : "Songs you open will show up here."}
              </Text>
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { paddingHorizontal: 20, marginBottom: 14, flexDirection: "row", alignItems: "center", gap: 12 },
  themeButton: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 26, fontWeight: "800" },
  subtitle: { fontSize: 13.5, marginTop: 2 },
  segment: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 4,
    borderRadius: 22,
    borderWidth: 1,
  },
  segmentButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: 18,
  },
  segmentText: { fontSize: 14, fontWeight: "700" },
  footer: { marginTop: "auto" },
  listContent: { paddingHorizontal: 16, paddingBottom: 20, flexGrow: 1 },
  empty: { alignItems: "center", justifyContent: "center", paddingTop: 70, paddingHorizontal: 30, gap: 10 },
  emptyTitle: { fontSize: 18, fontWeight: "700", marginTop: 4 },
  emptyText: { fontSize: 14, textAlign: "center", lineHeight: 20 },
});
