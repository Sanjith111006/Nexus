/**
 * Where to go after login (PRD §6.5, §10.1). The `next` value comes from the URL, so only
 * same-origin relative paths are accepted — never `//host`, `/\host` or absolute URLs, which
 * would make the login page an open redirect.
 */

export const LOGIN_PATH = "/login";
export const DEFAULT_AFTER_LOGIN = "/";
const MAX_NEXT_LENGTH = 2048;

export function safeNextPath(raw: string | null | undefined): string {
  if (typeof raw !== "string") {
    return DEFAULT_AFTER_LOGIN;
  }
  const value = raw.trim();
  if (
    value.length === 0 ||
    value.length > MAX_NEXT_LENGTH ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\") ||
    value.includes("\\") ||
    value === LOGIN_PATH ||
    value.startsWith(`${LOGIN_PATH}?`) ||
    value.startsWith(`${LOGIN_PATH}/`)
  ) {
    return DEFAULT_AFTER_LOGIN;
  }
  return value;
}

export type LoginReason = "expired";

/** `/login?next=/admin&reason=expired` */
export function loginHref(nextPath: string, reason?: LoginReason): string {
  const params = new URLSearchParams({ next: safeNextPath(nextPath) });
  if (reason) {
    params.set("reason", reason);
  }
  return `${LOGIN_PATH}?${params.toString()}`;
}
