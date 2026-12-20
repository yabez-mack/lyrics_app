import { hasAudio } from "@/lib/audio";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { memo } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import type { useAppTheme } from "@/hooks/useAppTheme";
import { getYoutubeId } from "@/lib/youtube";

type Theme = ReturnType<typeof useAppTheme>;

export const SongCard = memo(function SongCard({
  item,
  theme,
  onOpen,
  onEdit,
  onDelete,
  canEdit,
  isFav,
  onToggleFav,
}: {
  item: any;
  canEdit: boolean;
  isFav: boolean;
  onToggleFav: (item: any) => void;
  theme: Theme;
  onOpen: (item: any) => void;
  onEdit: (item: any) => void;
  onDelete?: (item: any) => void;
}) {
  const hasVideo = !!getYoutubeId(item.video_url);
  const hasMedia = hasVideo || hasAudio(item);
  return (
    <Pressable
      onPress={() => onOpen(item)}
      onLongPress={canEdit && onDelete ? () => onDelete(item) : undefined}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: theme.card,
          borderColor: theme.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.avatarWrap}>
        <Image
          resizeMethod="resize"
          fadeDuration={0}
          style={[styles.avatar, { borderColor: theme.tint + "55" }]}
          source={
            item.image
              ? { uri: item.image }
              : require("../assets/images/user.png")
          }
        />
        {hasMedia && (
          <View
            accessibilityLabel={hasVideo ? "Has video" : "Has audio"}
            style={[
              styles.videoBadge,
              { backgroundColor: theme.tint, borderColor: theme.card },
            ]}
          >
            <MaterialIcons
              name={hasVideo ? "play-arrow" : "headphones"}
              size={hasVideo ? 14 : 12}
              color={theme.background}
            />
          </View>
        )}
        <View
          style={[
            styles.numberPill,
            { backgroundColor: theme.button, borderColor: theme.card },
          ]}
        >
          <Text style={styles.numberText}>{item.serial_no}</Text>
        </View>
      </View>

      <View style={styles.cardBody}>
        <Text
          numberOfLines={1}
          style={[styles.songTitle, { color: theme.text }]}
        >
          {item.name}
        </Text>
        {!!item.artist && (
          <Text
            numberOfLines={1}
            style={[styles.meta, { color: theme.secondary_text }]}
          >
            {item.artist}
          </Text>
        )}
        {!!item.album && (
          <Text numberOfLines={1} style={[styles.album, { color: theme.icon }]}>
            {item.album}
          </Text>
        )}
      </View>

      <View style={styles.actions}>
        <Pressable
          hitSlop={8}
          onPress={() => onToggleFav(item)}
          style={styles.iconButton}
          accessibilityLabel={
            isFav ? "Remove from favorites" : "Add to favorites"
          }
        >
          <MaterialIcons
            name={isFav ? "favorite" : "favorite-border"}
            size={22}
            color={isFav ? "#E5484D" : theme.icon}
          />
        </Pressable>
        {canEdit && (
          <Pressable
            hitSlop={8}
            onPress={() => onEdit(item)}
            style={[styles.editButton, { backgroundColor: theme.tint + "1F" }]}
          >
            <MaterialIcons name="edit" size={17} color={theme.tint} />
          </Pressable>
        )}
      </View>
    </Pressable>
  );
});

export function Separator() {
  return <View style={{ height: 10 }} />;
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    paddingLeft: 14,
    paddingRight: 12,
    borderRadius: 18,
    borderWidth: 1,
    shadowColor: "#122437",
    shadowOpacity: 0.07,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  avatarWrap: { width: 52, height: 52, marginBottom: 6 },
  avatar: { width: 52, height: 52, borderRadius: 26, borderWidth: 2 },
  numberPill: {
    position: "absolute",
    bottom: -6,
    alignSelf: "center",
    minWidth: 30,
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
  },
  videoBadge: {
    position: "absolute",
    top: -3,
    right: -5,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  numberText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  cardBody: { flex: 1, gap: 3 },
  songTitle: { fontSize: 16.5, fontWeight: "700", lineHeight: 22 },
  meta: { fontSize: 13.5 },
  album: { fontSize: 12.5 },
  editButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  actions: { flexDirection: "row", alignItems: "center", gap: 6 },
  iconButton: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
});
