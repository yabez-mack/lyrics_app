import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";
import { Alert } from "react-native";

import { SongForm, type SongValues } from "@/components/SongForm";
import { describeError, postJson } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { refreshSongsCache } from "@/lib/songsStore";

export default function EditSong() {
  const { ready, canEdit, token } = useAuth();
  const [song, setSong] = useState<any>(null);

  useEffect(() => {
    AsyncStorage.getItem("song")
      .then((value) => value && setSong(JSON.parse(value)))
      .catch(() => {});
  }, []);

  // Only logged-in users with the songs module can edit.
  if (!ready || !canEdit || !song) return null;

  const initial: SongValues = {
    serial_no: String(song.serial_no ?? ""),
    name: song.name ?? "",
    artist: song.artist ?? "",
    album: song.album ?? "",
    language: song.language ?? "",
    image: song.image ?? "",
    video_url: song.video_url ?? "",
    song: song.song ?? "",
  };

  const save = async (v: SongValues) => {
    try {
      const data = await postJson("update_song", {
        token,
        id: song.id,
        name: v.name,
        song: v.song,
        serial_no: v.serial_no,
        artist: v.artist,
        image: v.image,
        index: song.index,
        album: v.album,
        language: v.language,
        video_url: v.video_url,
      });
      if (data.status === "success") {
        await refreshSongsCache(); // so Home shows the updated song
        Alert.alert("Song Updated Successfully");
        return true;
      }
      Alert.alert(data.message);
    } catch (e) {
      Alert.alert(...describeError(e, "Turn on your internet to save changes."));
    }
    return false;
  };

  return <SongForm initial={initial} submitLabel="Save Changes" lockSerialNo warnOnLeave onSubmit={save} />;
}
