"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { ApiError, setSessionEndedHandler } from "@/lib/api";
import { authApi } from "@/lib/auth";
import type { User } from "@/lib/types";

type AuthState = {
  /** undefined while the first /me check is running, null when signed out. */
  user: User | null | undefined;
  login: (identifier: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  setUser: (user: User) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    authApi
      .me()
      .then((u) => active && setUserState(u))
      .catch((err) => {
        if (!active) return;
        // A network error is not a sign-out, but we can't show protected pages either.
        setUserState(null);
        if (!(err instanceof ApiError) || err.status !== 401) console.error(err);
      });
    setSessionEndedHandler(() => setUserState(null));
    return () => {
      active = false;
      setSessionEndedHandler(null);
    };
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const u = await authApi.login(identifier, password);
    setUserState(u);
    return u;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setUserState(null);
    }
  }, []);

  const setUser = useCallback((u: User) => setUserState(u), []);

  const value = useMemo(() => ({ user, login, logout, setUser }), [user, login, logout, setUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}

/** The signed-in user; only call inside the (app) layout, which guarantees one. */
export function useUser() {
  const { user } = useAuth();
  if (!user) throw new Error("useUser called without a signed-in user");
  return user;
}
