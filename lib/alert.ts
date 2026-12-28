import { useSyncExternalStore } from "react";

/**
 * The app's own pop-ups, drawn by <AlertHost /> in the current theme.
 * `Alert.alert` takes the same arguments as React Native's, so it can be used in its place.
 */
export type AlertButton = {
  text: string;
  style?: "default" | "cancel" | "destructive";
  onPress?: () => void;
};

export type AlertRequest = { title: string; message?: string; buttons: AlertButton[] };

let queue: AlertRequest[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const Alert = {
  // A fourth "options" argument is accepted and ignored: these pop-ups never close on an outside tap.
  alert(title: string, message?: string, buttons?: AlertButton[], _options?: unknown) {
    queue = [...queue, { title, message, buttons: buttons?.length ? buttons : [{ text: "OK" }] }];
    emit();
  },
};

export function dismissAlert() {
  queue = queue.slice(1);
  emit();
}

const current = () => queue[0] ?? null;

/** The pop-up to show now, if any. */
export function useAlertRequest(): AlertRequest | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    current,
    current,
  );
}
