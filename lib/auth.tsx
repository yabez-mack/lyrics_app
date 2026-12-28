import * as SecureStore from "expo-secure-store";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { plainMessage, postJson } from "@/lib/api";

const SESSION_KEY = "auth_session_v1";

/** The module id that allows adding, editing and deleting songs. */
export const SONGS_MODULE_ID = "2";

type Session = {
  token: string;
  userId: string;
  fullName: string;
  /** Module ids this user may use, as last saved from the server. */
  modules: string[];
};

type AuthState = {
  /** false until the saved session has been read from the phone. */
  ready: boolean;
  /** Logged in (the person may or may not have song access). */
  isLoggedIn: boolean;
  /** Logged in AND has module 2: may add, edit and delete songs. */
  canEdit: boolean;
  token: string | null;
  fullName: string | null;
  modules: string[];
  /** Resolves to an error message, or null when the login worked. */
  login: (userName: string, password: string) => Promise<string | null>;
  /** Re-reads this user's module access from the server. Resolves to an error message, or null. */
  refreshAccess: () => Promise<string | null>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

/** The server sends module ids as "1,2,4"; accept an array too. */
function parseModules(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v).trim()).filter(Boolean);
  if (typeof value === "string") return value.split(",").map((v) => v.trim()).filter(Boolean);
  if (typeof value === "number") return [String(value)];
  return [];
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  const save = useCallback(async (next: Session | null) => {
    setSession(next);
    try {
      if (next) await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
      else await SecureStore.deleteItemAsync(SESSION_KEY);
    } catch {}
  }, []);

  /**
   * Asks the server about this token. Returns the refreshed session,
   * "invalid" if the server rejected the token, or throws when unreachable.
   */
  const check = useCallback(async (current: Session): Promise<Session | "invalid"> => {
    const res = await postJson("validate_token", { token: current.token });
    if (res?.status === "success" && res.data) {
      return {
        token: String(res.data.token ?? current.token),
        userId: String(res.data.user_id ?? current.userId),
        fullName: String(res.data.full_name ?? current.fullName),
        modules: parseModules(res.data.module_access),
      };
    }
    return "invalid";
  }, []);

  // Restore the saved login. Offline it stays logged in with the saved access;
  // online the token and module access are re-checked.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let saved: Session | null = null;
      try {
        const raw = await SecureStore.getItemAsync(SESSION_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        saved = parsed ? { ...parsed, modules: parseModules(parsed.modules) } : null;
      } catch {}
      if (cancelled) return;
      setSession(saved);
      setReady(true);
      if (!saved) return;
      try {
        const result = await check(saved);
        if (cancelled) return;
        await save(result === "invalid" ? null : result);
      } catch {
        // offline / server unreachable: keep the saved login and access
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [check, save]);

  const login = useCallback(
    async (userName: string, password: string) => {
      try {
        const res = await postJson("validate_user", {
          user_name: userName.trim(),
          password,
        });
        if (res?.status !== "success" || !res.token) {
          return plainMessage(
            res?.message,
            res?.message ? "Couldn't log in right now. Please try again later." : "Login failed. Check your username and password.",
          );
        }
        let next: Session = {
          token: String(res.token),
          userId: String(res.user?.user_id ?? ""),
          fullName: String(res.user?.full_name ?? userName),
          modules: parseModules(res.user?.module_access),
        };
        try {
          const checked = await check(next); // gets the module access list
          if (checked !== "invalid") next = checked;
        } catch {}
        await save(next);
        return null;
      } catch {
        return "No internet connection. Turn on your internet to log in.";
      }
    },
    [check, save]
  );

  const refreshAccess = useCallback(async () => {
    if (!session) return null;
    try {
      const result = await check(session);
      if (result === "invalid") {
        await save(null);
        return "Your login has expired. Please log in again.";
      }
      await save(result);
      return null;
    } catch {
      return "No internet connection. Turn on your internet and try again.";
    }
  }, [session, check, save]);

  const logout = useCallback(() => save(null), [save]);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      isLoggedIn: !!session,
      canEdit: !!session && session.modules.includes(SONGS_MODULE_ID),
      token: session?.token ?? null,
      fullName: session?.fullName ?? null,
      modules: session?.modules ?? [],
      login,
      refreshAccess,
      logout,
    }),
    [ready, session, login, refreshAccess, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
