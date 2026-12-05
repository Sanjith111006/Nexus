import { contentSecurityPolicy, securityHeaders, webSocketOrigin } from "@/lib/securityHeaders";

describe("security headers (T20.2)", () => {
  it("takes only the origin of a WebSocket URL", () => {
    expect(webSocketOrigin("wss://nexus-api.onrender.com/ws")).toBe("wss://nexus-api.onrender.com");
    expect(webSocketOrigin("ws://localhost:8080/ws")).toBe("ws://localhost:8080");
    expect(webSocketOrigin("https://evil.example/ws")).toBeNull();
    expect(webSocketOrigin("not a url")).toBeNull();
    expect(webSocketOrigin(undefined)).toBeNull();
  });

  it("limits connections to this origin plus the STOMP origin and blocks framing", () => {
    const csp = contentSecurityPolicy({ wsUrl: "wss://api.example.test/ws", production: true });
    expect(csp).toContain("connect-src 'self' wss://api.example.test");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("allows eval only in development", () => {
    expect(contentSecurityPolicy({ wsUrl: undefined, production: false })).toContain(
      "'unsafe-eval'",
    );
  });

  it("sends HSTS only in production", () => {
    const keys = (production: boolean) =>
      securityHeaders({ wsUrl: undefined, production }).map((header) => header.key);
    expect(keys(true)).toContain("Strict-Transport-Security");
    expect(keys(false)).not.toContain("Strict-Transport-Security");
    expect(keys(false)).toEqual(
      expect.arrayContaining([
        "Content-Security-Policy",
        "X-Content-Type-Options",
        "Referrer-Policy",
        "X-Frame-Options",
      ]),
    );
  });
});
