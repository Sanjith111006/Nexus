import { apiRequest } from "./client";
import type { LoginRequest, RegisterRequest, User } from "./types";

/** API.md §6.1 — A1–A4. The session lives in the HttpOnly `nexus_session` cookie only. */

export function register(request: RegisterRequest, signal?: AbortSignal): Promise<User> {
  return apiRequest<User>("/auth/register", {
    method: "POST",
    body: request,
    ...(signal ? { signal } : {}),
  });
}

export function login(request: LoginRequest, signal?: AbortSignal): Promise<User> {
  return apiRequest<User>("/auth/login", {
    method: "POST",
    body: request,
    ...(signal ? { signal } : {}),
  });
}

export function logout(): Promise<void> {
  return apiRequest<void>("/auth/logout", { method: "POST" });
}

/** A4 — rejects with `UNAUTHENTICATED` for guests, which callers treat as "not logged in". */
export function getCurrentUser(signal?: AbortSignal): Promise<User> {
  return apiRequest<User>("/auth/me", {
    handleUnauthenticated: false,
    ...(signal ? { signal } : {}),
  });
}
