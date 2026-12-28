import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useState } from "react";

import { Alert } from "@/lib/alert";
import { SongForm, type SongValues } from "@/components/SongForm";
import { describeError, plainMessage, postJson, postJsonProgress } from "@/lib/api";
import type { PickedAudio } from "@/lib/audioFile";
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
    audio_url: song.audio_url ?? "",
    song: song.song ?? "",
  };

  const save = async (
    v: SongValues,
    audio: PickedAudio | null,
    onProgress: (fraction: number) => void,
  ) => {
    try {
      const payload = {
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
        // A picked mp3 is sent in audio_url as base64; otherwise the typed link.
        audio_url: audio ? audio.base64 : v.audio_url.trim(),
      };
      const data = audio
        ? await postJsonProgress("update_song", payload, onProgress)
        : await postJson("update_song", payload);
      if (data.status === "success") {
        await refreshSongsCache(); // so Home shows the updated song
        Alert.alert("Song Updated Successfully");
        return true;
      }
      Alert.alert(plainMessage(data.message, "Couldn't save the song. Please try again."));
    } catch (e) {
      Alert.alert(
        ...describeError(e, "Turn on your internet to save changes."),
      );
    }
    return false;
  };

  return (
    <SongForm
      initial={initial}
      submitLabel="Save Changes"
      lockSerialNo
      draftKey={`song_draft_edit_${song.id}`}
      warnOnLeave
      onSubmit={save}
    />
  );
}
