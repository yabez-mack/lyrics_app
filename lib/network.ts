import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";

// A tiny "is the internet working?" check: ask the app's own server and see whether it answers.
// (Any reply, even an error page, means we are online; only a failure or timeout means offline.)
const PING_URL = "https://api.bcmmovement.in/";

let online = true; // assume online until a check says otherwise
const listeners = new Set<() => void>();

export async function checkOnline(): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  let ok = false;
  try {
    await fetch(PING_URL, { method: "HEAD", signal: controller.signal, cache: "no-store" });
    ok = true;
  } catch {
    ok = false;
  } finally {
    clearTimeout(timer);
  }
  if (ok !== online) {
    online = ok;
    listeners.forEach((l) => l());
  }
  return ok;
}

export const isOnline = () => online;

/** Call `cb` whenever the online / offline state changes. Returns an unsubscribe function. */
export function subscribeOnline(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** True while the phone can reach the internet. Re-checks on open, when the app returns, and every few seconds while `active`. */
export function useOnline(active = true): boolean {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => online,
    () => online,
  );
  useEffect(() => {
    if (!active) return;
    checkOnline();
    const timer = setInterval(checkOnline, 8000);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") checkOnline();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [active]);
  return value;
}
