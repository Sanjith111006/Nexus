# End-to-end tests (Playwright + axe)

Journeys J1–J6, account flows and accessibility checks (ARCHITECTURE.md §15.1, IMPLEMENTATION_PLAN
T20.5). They run a production build of the frontend against a **running backend with the seed
building** (`NEXUS_SEED_SAMPLE_DATA=true`).

1. Start Postgres and the backend (see the root README). The backend's `NEXUS_ALLOWED_ORIGINS`
   must include `http://localhost:3000`, or the live-update socket is refused.
2. Install the browser once: `npx playwright install chromium`
3. Run from `frontend/`:

```bash
E2E_ADMIN_EMAIL=admin@example.test E2E_ADMIN_PASSWORD='…' npm run test:e2e
```

| Variable                                | Default                       | Purpose                                                                             |
| --------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------- |
| `E2E_API_ORIGIN`                        | `http://localhost:8080`       | Backend the `/api` rewrite points at                                                |
| `E2E_WS_URL`                            | derived from `E2E_API_ORIGIN` | STOMP endpoint                                                                      |
| `E2E_BASE_URL`                          | `http://localhost:3000`       | Where the frontend is served                                                        |
| `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD` | —                             | The backend's bootstrap admin. Tests that change closures or data skip without them |

Tests that change closures or data undo their changes in `afterEach`, which also runs after a
timeout. Use test values only — never real credentials.

**Rate limits (API.md §9):** each run logs in twice and registers one user. The backend allows 20
login attempts per 15 minutes and 5 registrations per hour from one IP, so about four runs an hour
fit. Locally, restarting the backend resets its in-memory counters.
