import AsyncStorage from "@react-native-async-storage/async-storage";

const API_URL = "https://api.bcmmovement.in/lyric/get_songs";
const CACHE_KEY = "songs_cache_v1";
const TIMEOUT_MS = 12000;

export type SongsCache = { savedAt: number; data: any[] };

/** Songs (with lyrics) saved on the phone the last time the app was online. */
export async function loadCachedSongs(): Promise<SongsCache | null> {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.data)) return null;
    return parsed as SongsCache;
  } catch {
    return null;
  }
}

export async function saveCachedSongs(data: any[]): Promise<number> {
  const savedAt = Date.now();
  try {
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt, data }));
  } catch {
    // Storage full or unavailable: the app still works online.
  }
  return savedAt;
}

/** Downloads the full song list. Throws when offline, timed out, or the reply is not a list. */
export async function fetchSongsOnline(): Promise<any[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
      signal: controller.signal,
    });
    const json = await response.json();
    if (!Array.isArray(json?.data)) {
      throw new Error("Unexpected response");
    }
    return json.data;
  } finally {
    clearTimeout(timer);
  }
}

export function formatSavedAt(timestamp: number): string {
  return new Date(timestamp).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Re-downloads the list and saves it. Used after the admin adds or edits a song; never throws. */
export async function refreshSongsCache(): Promise<void> {
  try {
    const data = await fetchSongsOnline();
    await saveCachedSongs(data);
  } catch {
    // Offline or server error: the old saved copy stays.
  }
}
