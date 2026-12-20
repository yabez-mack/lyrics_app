import { Directory, File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";

import { resolveAudio } from "@/lib/audio";
import { createPersistedStore, songId } from "@/lib/prefs";

/**
 * Offline audio. The user picks a folder on the phone once (Android's folder picker); songs are
 * saved there as normal files, so they stay on the phone's storage and the app plays them from there.
 */
type Saved = { uri: string; size: number };
type State = { dirUri: string | null; dirName: string; files: Record<string, Saved> };

const store = createPersistedStore<State>("audio_downloads_v1", { dirUri: null, dirName: "", files: {} });

// Download progress (0..1) while a song is being saved. Kept in memory only.
const progressListeners = new Set<() => void>();
let progress: Record<string, number> = {};
function setProgress(id: string, value: number | null) {
  const next = { ...progress };
  if (value === null) delete next[id];
  else next[id] = value;
  progress = next;
  progressListeners.forEach((l) => l());
}

export function useDownloads() {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
export function useDownloadProgress() {
  return useSyncExternalStore(
    (cb) => {
      progressListeners.add(cb);
      return () => progressListeners.delete(cb);
    },
    () => progress,
    () => progress,
  );
}

const APP_FOLDER = "Christian Lyrics";
// Android's folder picker opens here, so you only have to tap "Use this folder".
const START_AT = "content://com.android.externalstorage.documents/document/primary%3ADocuments";

/**
 * One-time setup. Android asks you to allow a folder once (it cannot be skipped); the app then
 * makes its own "Christian Lyrics" folder inside it and uses that folder for every download after.
 */
export async function chooseFolder(): Promise<boolean> {
  try {
    const picked = await Directory.pickDirectoryAsync(START_AT);
    let target = picked;
    if (picked.name !== APP_FOLDER) {
      const existing = picked.list().find((e) => e instanceof Directory && e.name === APP_FOLDER) as Directory | undefined;
      target = existing ?? picked.createDirectory(APP_FOLDER);
    }
    store.set({ ...store.get(), dirUri: target.uri, dirName: APP_FOLDER });
    return true;
  } catch {
    return false; // cancelled
  }
}

/** The saved file for a song, if it is still there (the user may delete it in a file manager). */
export function localUriFor(song: any): string | null {
  const saved = store.get().files[songId(song)];
  if (!saved) return null;
  try {
    if (new File(saved.uri).exists) return saved.uri;
  } catch {}
  return null;
}

const pad = (n: string) => String(n ?? "").padStart(3, "0");

export async function downloadSong(song: any): Promise<void> {
  const state = store.get();
  const id = songId(song);
  const { url } = resolveAudio(song);
  if (!state.dirUri) throw new Error("Choose a folder first.");
  if (!id || !url) throw new Error("This song has no audio link.");
  if (localUriFor(song)) return;

  setProgress(id, 0);
  const cache = new File(Paths.cache, `dl-${id}.tmp`);
  try {
    if (cache.exists) cache.delete();
    await File.downloadFileAsync(url, cache, {
      idempotent: true,
      onProgress: ({ bytesWritten, totalBytes }) => {
        if (totalBytes > 0) setProgress(id, Math.min(bytesWritten / totalBytes, 0.99));
      },
    });
    const size = cache.size ?? 0;
    if (!size) throw new Error("The download was empty.");

    const dir = new Directory(state.dirUri);
    const target = dir.createFile(`Christian Lyrics ${pad(song.serial_no)}.cly`, "application/octet-stream");
    try {
      // Write the downloaded bytes into the chosen folder's file.
      await target.write(await cache.bytes());
      if (!target.size) throw new Error("The saved file is empty.");
    } catch (e) {
      try {
        target.delete(); // never leave an empty file behind
      } catch {}
      throw e;
    }

    const cur = store.get();
    store.set({ ...cur, files: { ...cur.files, [id]: { uri: target.uri, size } } });
  } finally {
    try {
      if (cache.exists) cache.delete();
    } catch {}
    setProgress(id, null);
  }
}

export function removeDownload(song: any) {
  const id = songId(song);
  const cur = store.get();
  const saved = cur.files[id];
  if (!saved) return;
  try {
    const f = new File(saved.uri);
    if (f.exists) f.delete();
  } catch {}
  const files = { ...cur.files };
  delete files[id];
  store.set({ ...cur, files });
}
