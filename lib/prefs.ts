import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useMemo, useSyncExternalStore } from "react";

import type { ThemeId } from "@/constants/Colors";

type Listener = () => void;

/** A small value kept in memory, saved on the phone, and shared by every screen. */
export function createPersistedStore<T>(key: string, initial: T) {
  let value = initial;
  const listeners = new Set<Listener>();
  const notify = () => listeners.forEach((l) => l());

  AsyncStorage.getItem(key)
    .then((raw) => {
      if (raw === null) return;
      try {
        value = JSON.parse(raw) as T;
        notify();
      } catch {}
    })
    .catch(() => {});

  return {
    get: () => value,
    set(next: T) {
      value = next;
      notify();
      AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const favoritesStore = createPersistedStore<string[]>("favorites_v1", []);
const recentsStore = createPersistedStore<string[]>("recents_v1", []);
const themeIdStore = createPersistedStore<ThemeId>("theme_id_v1", "default");

const idOf = (song: any) => String(song?.id ?? song?.serial_no ?? "");

export function useFavorites() {
  const ids = useSyncExternalStore(
    favoritesStore.subscribe,
    favoritesStore.get,
    favoritesStore.get,
  );
  const set = useMemo(() => new Set(ids), [ids]);
  const toggle = useCallback((song: any) => {
    const id = idOf(song);
    if (!id) return;
    const current = favoritesStore.get();
    favoritesStore.set(
      current.includes(id) ? current.filter((x) => x !== id) : [id, ...current],
    );
  }, []);
  return { ids, set, toggle };
}

export function useRecents() {
  return useSyncExternalStore(
    recentsStore.subscribe,
    recentsStore.get,
    recentsStore.get,
  );
}

/** Remember that a song was just opened (newest first, max 15). */
export function addRecent(song: any) {
  const id = idOf(song);
  if (!id) return;
  recentsStore.set(
    [id, ...recentsStore.get().filter((x) => x !== id)].slice(0, 15),
  );
}

export { idOf as songId };

export function useThemeId(): ThemeId {
  const id = useSyncExternalStore(
    themeIdStore.subscribe,
    themeIdStore.get,
    themeIdStore.get,
  );
  return id === "christmas" ? "christmas" : "default";
}

export function setThemeId(id: ThemeId) {
  themeIdStore.set(id);
}

const keepAwakeStore = createPersistedStore<boolean>("keep_awake_v1", true);

/** Whether the screen stays on while a song is open (on by default). */
export function useKeepScreenOn(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(
    keepAwakeStore.subscribe,
    keepAwakeStore.get,
    keepAwakeStore.get,
  );
  return [on !== false, keepAwakeStore.set];
}
