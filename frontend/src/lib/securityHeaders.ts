/**
 * Frontend security headers (ARCHITECTURE.md §14.2, IMPLEMENTATION_PLAN T20.2): CSP limited to
 * this origin plus the STOMP origin, HSTS in production, nosniff, a strict referrer policy and no
 * framing. Used by `next.config.ts`; kept here so the rules can be unit-tested.
 */

export interface SecurityHeaderOptions {
  /** `NEXT_PUBLIC_WS_URL`, e.g. `wss://nexus-api.onrender.com/ws`. */
  readonly wsUrl: string | undefined;
  readonly production: boolean;
}

export interface HeaderEntry {
  readonly key: string;
  readonly value: string;
}

/** Two years, the usual HSTS value; no `preload` until the team owns the domain. */
export const HSTS_MAX_AGE_SECONDS = 63_072_000;

/** `wss://api.example.com/ws` → `wss://api.example.com`; invalid or non-WebSocket URLs → null. */
export function webSocketOrigin(wsUrl: string | undefined): string | null {
  if (!wsUrl) return null;
  try {
    const url = new URL(wsUrl);
    return url.protocol === "ws:" || url.protocol === "wss:"
      ? `${url.protocol}//${url.host}`
      : null;
  } catch {
    return null;
  }
}

export function contentSecurityPolicy({ wsUrl, production }: SecurityHeaderOptions): string {
  const ws = webSocketOrigin(wsUrl);
  const directives: Record<string, readonly string[]> = {
    "default-src": ["'self'"],
    // Next.js inlines its bootstrap scripts in statically rendered pages (no nonce without a
    // server), so inline scripts are allowed; `eval` only in development (fast refresh).
    "script-src": ["'self'", "'unsafe-inline'", ...(production ? [] : ["'unsafe-eval'"])],
    // next/font and React inject <style> tags.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    // REST goes through the same-origin /api rewrite; only the STOMP socket is cross-origin.
    "connect-src": ["'self'", ...(ws ? [ws] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    ...(production ? { "upgrade-insecure-requests": [] } : {}),
  };
  return Object.entries(directives)
    .map(([name, values]) => [name, ...values].join(" "))
    .join("; ");
}

export function securityHeaders(options: SecurityHeaderOptions): readonly HeaderEntry[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "X-Frame-Options", value: "DENY" },
    // No camera, microphone or location: NEXUS never asks for them (PRD NFR-PRV).
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    ...(options.production
      ? [
          {
            key: "Strict-Transport-Security",
            value: `max-age=${HSTS_MAX_AGE_SECONDS}; includeSubDomains`,
          },
        ]
      : []),
  ];
}
