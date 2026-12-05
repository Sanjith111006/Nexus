import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end journeys J1–J6 with axe checks (ARCHITECTURE.md §15.1, IMPLEMENTATION_PLAN T20.5).
 * Runs a production build against a running backend; see `e2e/README.md`.
 */
const apiOrigin = process.env.E2E_API_ORIGIN ?? "http://localhost:8080";
const wsUrl = process.env.E2E_WS_URL ?? apiOrigin.replace(/^http/, "ws") + "/ws";
// Must be an origin in the backend's NEXUS_ALLOWED_ORIGINS, or the WebSocket handshake fails.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const port = new URL(baseURL).port || "3000";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  // Journeys share one seeded backend and some change closures, so they run one at a time.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run build && npm run start -- --port ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: { NEXUS_API_ORIGIN: apiOrigin, NEXT_PUBLIC_WS_URL: wsUrl },
  },
});
