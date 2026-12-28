import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { useState } from "react";
import { ActivityIndicator, Pressable, RefreshControl, StyleSheet } from "react-native";

import { useAppTheme } from "@/hooks/useAppTheme";
import { Alert } from "@/lib/alert";
import { describeError } from "@/lib/api";
import { fetchSongsOnline, saveCachedSongs } from "@/lib/songsStore";

/** Pull-to-refresh and a refresh button for a song list: downloads the songs again and saves them on the phone. */
export function usePullSongs(setSongs: (songs: any[]) => void) {
  const theme = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const data = await fetchSongsOnline();
      await saveCachedSongs(data);
      setSongs(data);
    } catch (error) {
      // The songs already on screen stay.
      Alert.alert(...describeError(error, "Showing the songs saved on your phone."));
    } finally {
      setRefreshing(false);
    }
  };

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={refresh}
      colors={[theme.tint]}
      tintColor={theme.tint}
      progressBackgroundColor={theme.card}
    />
  );

  const refreshButton = (
    <Pressable
      onPress={refresh}
      disabled={refreshing}
      accessibilityRole="button"
      accessibilityLabel="Refresh songs"
      style={[styles.button, { backgroundColor: theme.search_box, borderColor: theme.border }]}
    >
      {refreshing ? (
        <ActivityIndicator size="small" color={theme.tint} />
      ) : (
        <MaterialIcons name="refresh" size={22} color={theme.tint} />
      )}
    </Pressable>
  );

  return { refreshControl, refreshButton };
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
});
