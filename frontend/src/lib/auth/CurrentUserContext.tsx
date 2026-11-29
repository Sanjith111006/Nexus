"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import * as authApi from "@/lib/api/auth";
import { setUnauthenticatedHandler } from "@/lib/api/client";
import type { LoginRequest, RegisterRequest, User } from "@/lib/api/types";
import { loginHref } from "./nextPath";

/**
 * Current user for the whole app (ARCHITECTURE.md §4.2), loaded from `GET /api/auth/me`.
 * A 401 there means "guest", not an error (API.md §6.1 A4). Role checks here only decide what
 * the UI shows; the backend enforces every permission (AGENTS.md §0 rule 4).
 */
export type CurrentUserState =
  | { readonly status: "loading" }
  | { readonly status: "guest" }
  | { readonly status: "authenticated"; readonly user: User };

export interface CurrentUserContextValue {
  readonly state: CurrentUserState;
  readonly user: User | null;
  readonly isAdmin: boolean;
  readonly login: (request: LoginRequest) => Promise<User>;
  readonly register: (request: RegisterRequest) => Promise<User>;
  readonly logout: () => Promise<void>;
}

const CurrentUserContext = createContext<CurrentUserContextValue | null>(null);

interface CurrentUserProviderProps {
  readonly children: ReactNode;
  /** Test seam: skip the initial `/auth/me` call and start in this state. */
  readonly initialState?: CurrentUserState;
}

export function CurrentUserProvider({ children, initialState }: CurrentUserProviderProps) {
  const router = useRouter();
  const [state, setState] = useState<CurrentUserState>(initialState ?? { status: "loading" });
  const skipInitialLoad = initialState !== undefined;

  useEffect(() => {
    if (skipInitialLoad) {
      return;
    }
    const controller = new AbortController();
    authApi
      .getCurrentUser(controller.signal)
      .then((user) => setState({ status: "authenticated", user }))
      .catch(() => {
        // 401 = guest. Network failures also fall back to guest; the global banner reports them.
        if (!controller.signal.aborted) {
          setState({ status: "guest" });
        }
      });
    return () => controller.abort();
  }, [skipInitialLoad]);

  // Session expired on a protected call → guest + login with a message (PRD §10.1).
  useEffect(() => {
    setUnauthenticatedHandler(() => {
      setState({ status: "guest" });
      const here = `${window.location.pathname}${window.location.search}`;
      router.replace(loginHref(here, "expired"));
    });
    return () => setUnauthenticatedHandler(null);
  }, [router]);

  const login = useCallback(async (request: LoginRequest) => {
    const user = await authApi.login(request);
    setState({ status: "authenticated", user });
    return user;
  }, []);

  const register = useCallback(async (request: RegisterRequest) => {
    const user = await authApi.register(request);
    setState({ status: "authenticated", user });
    return user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // Logout is idempotent server-side; the UI becomes guest even if the call failed.
      setState({ status: "guest" });
    }
  }, []);

  const value = useMemo<CurrentUserContextValue>(() => {
    const user = state.status === "authenticated" ? state.user : null;
    return { state, user, isAdmin: user?.role === "ADMIN", login, register, logout };
  }, [state, login, register, logout]);

  return <CurrentUserContext.Provider value={value}>{children}</CurrentUserContext.Provider>;
}

export function useCurrentUser(): CurrentUserContextValue {
  const value = useContext(CurrentUserContext);
  if (value === null) {
    throw new Error("useCurrentUser must be used inside CurrentUserProvider");
  }
  return value;
}
