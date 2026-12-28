import { createAudioPlayer, setAudioModeAsync, useAudioPlayerStatus } from "expo-audio";
import { useSyncExternalStore } from "react";
import { PermissionsAndroid, Platform } from "react-native";

import { Alert } from "@/lib/alert";
import { resolveAudio, resolveMedia } from "@/lib/audio";
import { localUriFor } from "@/lib/downloads";
import { isOnline, subscribeOnline } from "@/lib/network";
import { songId } from "@/lib/prefs";

/**
 * One shared audio player for the whole app, so a song keeps playing when you leave the
 * song page, browse other screens or lock the phone.
 */
export type NowPlaying = {
  url: string;
  /** The saved song object, so the mini-player can reopen the song page. */
  song: any;
};

// Keep the player and "now playing" info on globalThis. If the JavaScript bundle reloads
// (dev reload, fast refresh) the native player keeps playing, so we must re-attach to the
// same player and track instead of creating a second one (which would play two songs at once).
type Shared = {
  player: ReturnType<typeof createAudioPlayer>;
  current: NowPlaying | null;
  modeSet: boolean;
  /** What the player actually has loaded: the web link, or the copy saved on the phone. */
  source?: string;
  /** The loaded track hit a playback error. The player stays stopped until it is loaded again. */
  failed?: boolean;
  /** Songs of the list being played, for next / previous and auto-advance. */
  queue: any[];
  sub?: { remove: () => void };
  offSub?: () => void;
  remoteSub?: { remove: () => void };
};
const g = globalThis as unknown as { __christianLyricsAudio?: Shared };
const shared: Shared = (g.__christianLyricsAudio ??= {
  player: createAudioPlayer(null),
  current: null,
  modeSet: false,
  queue: [],
});
const player = shared.player;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function getPlayer() {
  return player;
}

export function useNowPlaying(): NowPlaying | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => shared.current,
    () => shared.current,
  );
}

/** Live status of the shared player (position, playing, duration…). */
export function useSharedStatus() {
  return useAudioPlayerStatus(player);
}

function lockScreenInfo(song: any) {
  return {
    title: String(song?.name ?? "").trim() || "Christian Lyrics",
    artist: String(song?.artist ?? "").trim() || "Christian Lyrics",
    albumTitle: String(song?.album ?? "").trim() || undefined,
    artworkUrl: resolveMedia(song?.image).split("#")[0] || undefined,
  };
}

async function ensureMode() {
  if (shared.modeSet) return;
  shared.modeSet = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      shouldPlayInBackground: true,
      interruptionMode: "doNotMix",
    });
  } catch {
    shared.modeSet = false;
  }
}

// Android 13+ needs permission to show the "now playing" notification.
let askedNotifications = false;
async function ensureNotificationPermission() {
  if (askedNotifications || Platform.OS !== "android" || Number(Platform.Version) < 33) return;
  askedNotifications = true;
  try {
    await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS" as any);
  } catch {}
}

/** A song can be played if the phone is online or the song is saved on the phone. */
const isPlayable = (song: any) => isOnline() || !!localUriFor(song);

/** Point the player at a link or saved file, carrying on from `position` seconds. */
function load(source: string, position: number) {
  shared.source = source;
  shared.failed = false;
  player.replace(source);
  if (position > 0) player.seekTo(position);
}

/** Start (or resume) a song. Loads the track first if it is not the one already loaded. */
export async function playAudio(url: string, song: any): Promise<boolean> {
  if (!isPlayable(song)) {
    Alert.alert("You are offline", "This song is not saved on your phone. Connect to the internet, or pick one with a green tick.");
    return false;
  }
  await ensureMode();
  await ensureNotificationPermission();
  // A different song (even if it shares the same audio file, as the test clip does) restarts the player.
  const isNewSong =
    !shared.current || shared.current.url !== url || songId(shared.current.song) !== songId(song);
  // The same song also reloads if it failed (play() alone does not retry), or if it is paused and
  // there is now a better place to read it from, e.g. it was streamed first and saved afterwards:
  // the old web link cannot play offline.
  const source = localUriFor(song) ?? url;
  if (isNewSong || shared.failed || (!player.playing && shared.source !== source)) {
    shared.current = { url, song };
    load(source, isNewSong ? 0 : player.currentTime); // same player, so the old song stops before the new one starts
    emit();
  }
  // Lock-screen / notification controls also keep Android playing in the background.
  player.setActiveForLockScreen(true, lockScreenInfo(shared.current!.song), {
    showPreviousTrack: true,
    showNextTrack: true,
    showSeekBackward: false,
    showSeekForward: false,
  } as any);
  player.play();
  return true;
}

/** Pause from inside the app. The notification / lock-screen card is hidden too; pressing play shows it again.
 *  (Pausing from the notification itself does not come through here, so there the card stays.) */
export function pauseAudio() {
  try {
    player.pause();
    player.clearLockScreenControls();
  } catch {}
}

/** Stop and hide the mini-player. */
export function stopAudio() {
  try {
    player.pause();
    player.clearLockScreenControls();
    player.replace(null as any);
  } catch {}
  shared.current = null;
  shared.source = undefined;
  emit();
}

/** Set the list that next / previous (and auto-advance) walk through. */
export function setAudioQueue(songs: any[]) {
  shared.queue = songs;
}

function step(delta: 1 | -1): boolean {
  if (!shared.current) return false;
  const id = songId(shared.current.song);
  let i = shared.queue.findIndex((q) => songId(q) === id);
  if (i < 0) i = delta === 1 ? -1 : shared.queue.length; // not in the list any more: start from an end
  for (let j = i + delta; j >= 0 && j < shared.queue.length; j += delta) {
    const song = shared.queue[j];
    const { url } = resolveAudio(song);
    if (url && isPlayable(song)) {
      playAudio(url, song);
      return true;
    }
  }
  return false;
}

export const playNext = () => step(1);
export const playPrevious = () => step(-1);

// Remember a failed load, and when a song ends go on to the next one in the list. (Re-attached on reload so there is only one listener.)
shared.sub?.remove();
shared.sub = player.addListener("playbackStatusUpdate", (st: any) => {
  if (st?.error) shared.failed = true;
  if (st?.didJustFinish && !step(1)) {
    // Nothing left to play: hide the notification / lock-screen card.
    try {
      player.clearLockScreenControls();
    } catch {}
  }
});

// Previous / Next pressed in the notification or on the lock screen (needs the patched expo-audio, see patches/).
shared.remoteSub?.remove();
shared.remoteSub = (player as any).addListener("remoteSkip", (e: any) => {
  step(e?.direction === -1 ? -1 : 1);
});

// If the connection drops while a song is streaming, switch to the saved copy if there is one,
// otherwise pause instead of "loading" forever. (Songs already playing from the phone are unaffected.)
shared.offSub?.();
shared.offSub = subscribeOnline(() => {
  if (isOnline() || !shared.current || !/^https?:/i.test(shared.source ?? "")) return;
  const local = localUriFor(shared.current.song);
  if (!local) return pauseAudio();
  const wasPlaying = player.playing;
  load(local, player.currentTime);
  if (wasPlaying) player.play();
});
