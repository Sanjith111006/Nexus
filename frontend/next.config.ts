import type { NextConfig } from "next";

/**
 * The browser calls the API on the frontend's own origin (`/api/*`); Next.js rewrites those
 * requests to the Spring Boot backend so the session cookie stays same-origin
 * (ARCHITECTURE.md §6.1, decision AD1). `NEXUS_API_ORIGIN` is read at build/server time only
 * and is never exposed to the browser (API.md §12.1).
 */
const apiOrigin = process.env.NEXUS_API_ORIGIN?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    if (!apiOrigin) {
      return [];
    }
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
