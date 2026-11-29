# NEXUS — Implementation Plan (IMPLEMENTATION_PLAN.md)

**Status:** Draft v1.0
**Sources of truth:** `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, `AGENTS.md`
**Scope:** MVP only (PRD §11.1). Nothing marked Post-MVP, [FUTURE] or out of scope is planned here.

---

## How to use this plan

- Phases are ordered by dependency. A phase starts only when its **prerequisites** are complete; phases on different tracks can run in parallel (see §1).
- Each task has an ID (`T4.3`), an owner (AGENTS.md §15), and is sized to be **one pull request** that can be implemented, tested and reviewed on its own (roughly ½–2 days).
- "Files" lists the folders/modules from ARCHITECTURE.md §3 that a task is expected to touch. It is a guide, not a limit — but touching anything else should be justified in the PR (AGENTS.md §0 rule 7).
- Every task must meet the AGENTS.md §14 Definition of Done in addition to its own completion criteria.
- Owners: **P1** Frontend · **P2** Backend · **P3** Mapping & Algorithms · **P4** Database & API · **PO** Project owner.

---

## 1. Phase Overview and Parallel Tracks

| Phase | Name | Main owner(s) | Prerequisites |
|---|---|---|---|
| 0 | Decisions and contract sign-off | PO, all | — |
| 1 | Repository and tooling foundation | P2, P1 | 0 (partial: AD2, DD2) |
| 2 | Backend platform (errors, security skeleton, contracts pipeline) | P2, P4 | 1 |
| 3 | Database schema and persistence layer | P4, P2 | 2 |
| 4 | Routing engine | P3 | 1 (runs parallel to 2–3) |
| 5 | Graph validation and seed building | P4, P3, P2 | 3, 4 |
| 6 | Authentication | P2 | 3 |
| 7 | Public read APIs | P2, P4 | 5 |
| 8 | Navigation API | P2, P3 | 4, 5, 7 |
| 9 | Frontend foundation and shared components | P1 | 2 (generated types pipeline) |
| 10 | 2D map component | P3 | 9 (tokens), IC1 agreed |
| 11 | Auth UI, Landing, 404 | P1 | 6, 7, 9 |
| 12 | Navigate page | P1, P3 | 8, 10, 11 |
| 13 | Explore page | P1 | 10, 12 (shared components) |
| 14 | Admin data management API | P2, P4 | 5, 6 |
| 15 | Admin data management UI | P1 | 11, 14 |
| 16 | Closures, real-time and rerouting (backend) | P2, P4 | 8, 14 |
| 17 | Real-time and closures (frontend) | P1, P3 | 12, 15, 16 |
| 18 | Algorithms comparison page | P3, P1 | 8, 10 |
| 19 | 3D view | P3, P1 | 12 |
| 20 | Hardening: security, rate limits, accessibility, performance | All | 12–19 |
| 21 | Deployment, backups and MVP acceptance | All | 20 |

**Parallel tracks after Phase 2:**

```
Backend   (P2/P4): 3 ──► 5 ──► 6 ──► 7 ──► 8 ──► 14 ──► 16 ─┐
Engine    (P3):    4 ──────► 5 (seed design) ──► 10 ──► 18 ──┤
Frontend  (P1):    9 ──► 11 ──► 12 ──► 13 ──► 15 ──► 17 ─────┼─► 19 ─► 20 ─► 21
```

Frontend work before an endpoint exists uses stubs that follow the agreed contract (AGENTS.md §15.4), never guessed shapes.

---

## Phase 0 — Decisions and Contract Sign-off

**Goal:** Remove every open question that would block or change foundational work.

| ID | Task | Owner |
|---|---|---|
| T0.1 | Name the project owner in AGENTS.md §15.1 (done: Person 3; roster uses roles, not names) | PO |
| T0.2 | Approve or change the **blocking decisions**: PRD D1, D2, D3, D4, D6, D9, D12 · DESIGN DD2, DD5 · ARCHITECTURE AD1, AD2, AD3 · DATABASE DB1, DB2 · API AP1, AP6 | PO |
| T0.3 | Approve the remaining decisions or explicitly defer them (they don't block Phases 1–5) | PO |
| T0.4 | Confirm hosting plan supports: always-on backend (AD3), two DB roles (DB2), backups (DB4) | P2, P4 |
| T0.5 | Draft and approve integration contracts IC2 (engine interface) and IC3 (schema↔entities) as written in the documents | P3+P2, P4+P2 |
| T0.6 | Create a GitHub issue per task in this plan, labelled by phase and owner | PO |

- **Files:** `docs/*.md` (decision rows marked approved, change logs).
- **Prerequisites:** None.
- **DB/API changes:** None (document updates only).
- **Tests:** None.
- **Completion criteria:** Every blocking decision is marked approved in its document; project owner named; IC2/IC3 approved; issues exist.

---

## Phase 1 — Repository and Tooling Foundation

**Goal:** A runnable empty monorepo with local database, both apps booting, and CI checking every PR.

| ID | Task | Owner |
|---|---|---|
| T1.1 | Create repository `NEXUS-Indoor-Navigation` with the ARCHITECTURE §3 top-level folders, `.gitignore` (all `.env*` except examples), `LICENSE`, `README.md` stub, and `docs/` containing the six documents plus this plan. Everyone works on `main` (no feature or `integration` branches, AGENTS.md §12.2); CI runs on every push to `main` | P2 |
| T1.2 | `infrastructure/docker-compose.yml` with PostgreSQL 16 for local development; README section "Start the database" | P4 |
| T1.3 | Backend skeleton: Maven project, Java 21, Spring Boot 3.x with approved modules only (ARCHITECTURE §2.1), `NexusApplication`, profiles `local`/`prod`, empty feature packages, `.env.example` | P2 |
| T1.4 | Backend typed configuration classes for every API.md §12.2 variable with **fail-fast** validation (missing required, JWT secret too short, insecure cookie in `prod`) | P2 |
| T1.5 | Backend health: Actuator with only `health` exposed, no details (API H1) | P2 |
| T1.6 | Frontend skeleton: Next.js App Router + TypeScript `strict`, ESLint + Prettier, empty route folders from ARCHITECTURE §3, `.env.example`, `/api` rewrite in `next.config.ts` driven by `NEXUS_API_ORIGIN` | P1 |
| T1.7 | CI workflow `ci.yml`: backend build + tests; frontend install, type-check, lint, unit tests, build. Dependabot for npm and Maven | P2 (P1 frontend jobs) |
| T1.8 | `backend/Dockerfile` (multi-stage, Java 21 runtime, non-root user) — builds locally and in CI | P2 |

- **Files:** repo root, `infrastructure/`, `backend/` (pom, application, config, resources), `frontend/` (config files, `src/app/`), `.github/workflows/`.
- **Prerequisites:** Phase 0 decisions AD2 (package layout) and DD2 (fonts are only needed in Phase 9, so not blocking).
- **DB/API changes:** None yet (database empty).
- **Tests:** Backend context-loads test; config-validation tests (missing variable fails startup); frontend placeholder unit test so the pipeline runs.
- **Completion criteria:** Fresh clone → README steps → Postgres, backend (`/actuator/health` = UP) and frontend (blank page) all run locally; CI green on `main`; no secrets in the repo.

---

## Phase 2 — Backend Platform

**Goal:** Shared backend behaviour every feature relies on: error format, request IDs, security skeleton, and the OpenAPI → TypeScript contract pipeline.

| ID | Task | Owner |
|---|---|---|
| T2.1 | `common` error model: domain exception types carrying API.md §4.3 codes; global handler producing RFC 9457 Problem Details with `code`, `requestId`, `errors`, `details`; generic `500` message | P2 |
| T2.2 | Request-ID filter (accept or generate `X-Request-Id`, add to logs and responses); structured JSON logging that excludes bodies, cookies and auth headers (API.md §13.1) | P2 |
| T2.3 | JSON conventions: reject unknown fields (AP1), 64 KB body limit, ISO-8601 UTC, `Cache-Control: no-store` on `/api/**` | P2 |
| T2.4 | Security configuration skeleton: stateless; URL rules (public reads/navigation/auth, `/api/admin/**` → ADMIN); `401`/`403` rendered as Problem Details; CSRF header filter (`X-Requested-With: nexus` on state-changing requests); CORS limited to `NEXUS_ALLOWED_ORIGINS` | P2 |
| T2.5 | springdoc-openapi setup (enabled by `NEXUS_API_DOCS_ENABLED`); CI step exports `docs/openapi.json` | P2 |
| T2.6 | Frontend type generation from `docs/openapi.json` into `src/lib/api/generated/` (dev dependency only); CI fails if generated files or the spec differ from what is committed | P1, P4 |
| T2.7 | `docs/api-contracts.md` skeleton (conventions, error codes, STOMP section) and `docs/decisions/` folder with ADR template | P4 |

- **Files:** `backend/…/common/`, `backend/…/config/`, `frontend/src/lib/api/generated/`, `frontend/package.json`, `.github/workflows/ci.yml`, `docs/`.
- **Prerequisites:** Phase 1.
- **DB/API changes:** No endpoints yet; establishes API conventions (API.md §2, §4).
- **Tests:** Handler tests for each error code mapping; request-ID echo/generation; unknown-field rejection; CSRF header missing → `403 CSRF_HEADER_MISSING`; `/api/admin/anything` → `401` as guest; contract-diff check fails on an intentional mismatch.
- **Completion criteria:** A test controller (removed before merge or kept test-only) demonstrates every error shape; OpenAPI exported and TS types generated in CI.

---

## Phase 3 — Database Schema and Persistence Layer

**Goal:** The complete DATABASE.md schema, created by migrations, with entities and repositories that validate against it.

| ID | Task | Owner |
|---|---|---|
| T3.1 | Flyway setup: migration user vs runtime user (DB2), `ddl-auto=validate`, schema `nexus` | P2, P4 |
| T3.2 | Migrations `V1` (schema, grants) and `V2__create_users` | P4 |
| T3.3 | `V3__create_buildings_floors` | P4 |
| T3.4 | `V4__create_navigation_graph` (nodes, edges, composite FKs, pair-unique expression index, CHECKs) | P4 |
| T3.5 | `V5__create_locations`, `V6__create_obstacles`, `V7__create_route_history` | P4 |
| T3.6 | Testcontainers base class; migration test (all apply on empty DB) and **constraint-existence test** for every named constraint/index in DATABASE.md | P4 |
| T3.7 | JPA entities + repositories for `user`, `building` (buildings, floors, locations), `graph` (nodes, edges), `closure` (obstacles), `navigation` (route history), with `version` fields; constraint-name → error-code mapping registered in the global handler | P2 |
| T3.8 | `database/er-diagram.png` and `database/README.md` | P4 |

- **Files:** `backend/src/main/resources/db/migration/`, `backend/…/{user,building,graph,closure,navigation}/` (entities, repositories only), `backend/…/common/` (constraint mapping), `backend/src/test/…/support/`, `database/`.
- **Prerequisites:** Phase 2; IC3 approved (T0.5).
- **DB/API changes:** **DB:** all 8 tables, constraints and indexes from DATABASE.md §4–§6. **API:** none.
- **Tests:** Migration + constraint-existence tests; repository tests proving key constraints reject bad rows (stairs accessible, self-loop, duplicate pair, second active obstacle, cross-building edge via composite FK, location node on another floor).
- **Completion criteria:** Backend starts against an empty DB, migrates, and passes Hibernate validation; all constraint tests green.

---

## Phase 4 — Routing Engine (parallel track)

**Goal:** A pure-Java, fully tested routing engine implementing IC2, independent of Spring and the database.

| ID | Task | Owner |
|---|---|---|
| T4.1 | Engine model: immutable `Graph`, `Node`, `Edge`, `EdgeType`, `NavigationPreferences`, `RouteResult` (status, reason, node/edge IDs, distance, explored count), `SearchTrace`; `PathfindingAlgorithm` interface (ARCHITECTURE §5.2) | P3 |
| T4.2 | Test graph builder utility for small hand-built graphs | P3 |
| T4.3 | `EdgeFilter`: blocked, unavailable elevator, avoid stairs, wheelchair (implies avoid stairs; excludes inaccessible); directed-edge handling | P3 |
| T4.4 | `CostModel` (distance; prefer-elevator stair penalty per D4) and `EuclideanHeuristic` (3D) | P3 |
| T4.5 | Dijkstra with deterministic tie-breaking and optional trace | P3 |
| T4.6 | A\* sharing filter, cost model and result type | P3 |
| T4.7 | Unit tests for PRD §12.3 T1–T9, T11, T13 on hand-built graphs; heuristic admissibility test; "no Spring imports in `routing`" check | P3 |

- **Files:** `backend/…/routing/**`, `backend/src/test/…/routing/**`.
- **Prerequisites:** Phase 1; IC2 approved (T0.5). Independent of Phases 2–3.
- **DB/API changes:** None.
- **Tests:** As listed; `routing` line coverage ≥ 90%.
- **Completion criteria:** Both algorithms return equal-cost paths on every test graph; all engine tests green; package has no framework dependencies.

---

## Phase 5 — Graph Validation and Seed Building

**Goal:** Enforce all graph rules in the service layer, load the demo building, and prove routing correctness on it.

| ID | Task | Owner |
|---|---|---|
| T5.1 | Seed building design: floor sizes, node layout and codes, edges, locations, and the required scenarios (one-way edge, longer-route block, unreachable block, stairs-only after elevator outage) documented as a table in `docs/api-contracts.md` or the seed header (IC6) | P3 → approved by P4 |
| T5.2 | `graph` validation service implementing DATABASE.md §4.5 service rules (same-floor corridors/doors, cross-floor stairs/elevators with matching node types, distance ≥ straight line, node inside floor, location rect inside floor, elevation order) returning `GRAPH_RULE_VIOLATION` field errors | P2 |
| T5.3 | `R__sample_building.sql` repeatable, idempotent seed; Flyway location toggled by `NEXUS_SEED_SAMPLE_DATA` | P4 |
| T5.4 | `GraphLoader`: two projection queries → immutable engine `Graph` (BigDecimal → double conversion) | P2 |
| T5.5 | Seed tests: seed loads, re-runs as no-op, passes the graph validator | P4 |
| T5.6 | **All-pairs tests** on the seed: Dijkstra = A\* distance (SC-2); A\* explores fewer nodes on average (SC-3); wheelchair routes never use stairs/inaccessible/unavailable edges (SC-4); scenario tests T3, T4, T6, T8, T9 on the seed | P3 |
| T5.7 | `AdminBootstrap`: create admin (and optional demo user) from env vars if absent; BCrypt cost 12 | P2 |

- **Files:** `backend/…/graph/`, `backend/…/auth/` (bootstrap), `backend/src/main/resources/db/seed/`, `backend/src/test/…/{graph,routing}/`.
- **Prerequisites:** Phases 3 and 4.
- **DB/API changes:** **DB:** seed data only (no schema change). **API:** none.
- **Tests:** As listed; validator unit tests for every rule (pass and fail case).
- **Completion criteria:** Local backend with seed enabled has 1 building, 3 floors, 20–30 nodes, ≥ 10 locations, an admin account from env; all-pairs and scenario tests green.

---

## Phase 6 — Authentication

**Goal:** Register, login, logout, current user, and role enforcement with the JWT cookie.

| ID | Task | Owner |
|---|---|---|
| T6.1 | JWT issuing/verification with Spring Security resource-server support; cookie `nexus_session` (HttpOnly, Secure per env, SameSite=Lax, Path=/api, 8 h); cookie bearer resolver; Bearer header only in `local` | P2 |
| T6.2 | `POST /api/auth/register` (A1) and `POST /api/auth/login` (A2) with validation, `EMAIL_TAKEN`, `INVALID_CREDENTIALS` (uniform message and timing) | P2 |
| T6.3 | `POST /api/auth/logout` (A3), `GET /api/auth/me` (A4); invalid cookie on public endpoints treated as guest and cleared | P2 |
| T6.4 | Login rate limiter (5 failures/account/15 min; 20 attempts/IP/15 min) and register limiter (5/IP/hour), `429` with `Retry-After` and RateLimit headers; trusted-proxy-hop client IP resolution (AP2) | P2 |
| T6.5 | Method-level ADMIN check helper for admin services (second enforcement layer) | P2 |

- **Files:** `backend/…/auth/`, `backend/…/user/`, `backend/…/config/` (security), `docs/openapi.json`, generated TS types.
- **Prerequisites:** Phase 3 (users table), Phase 5 T5.7 (bootstrap) can merge before or after.
- **DB/API changes:** **API:** A1–A4. **DB:** none.
- **Tests:** API tests for each endpoint (success, validation, conflict, wrong credentials, rate limit); cookie flags asserted; expired token → `401`; role in register body rejected (unknown field); `/api/admin/**` → `401` guest, `403` USER.
- **Completion criteria:** Admin from bootstrap can log in; `me` returns the user; logout clears the cookie; OpenAPI and TS types updated.

---

## Phase 7 — Public Read APIs

**Goal:** Everything the frontend needs to draw and search a building.

| ID | Task | Owner |
|---|---|---|
| T7.1 | `GET /api/buildings` (P1) | P2 |
| T7.2 | `GET /api/buildings/{id}/map` (P2): building, ordered floors, nodes, edges with `blocked`/`blockedReason`/`available`, locations, `generatedAt`; the planned 4–5 queries, no N+1 | P2 |
| T7.3 | `GET /api/locations/search` (P3): validation, `ILIKE` on name and room code, type filter, AP4 ranking, limit 10/max 20 | P2 |
| T7.4 | Document request/response examples for P1–P3 in `docs/api-contracts.md`; confirm DTO field names match API.md §6.0 | P4 |

- **Files:** `backend/…/building/`, `backend/…/graph/` (read DTOs), `docs/`, generated TS types.
- **Prerequisites:** Phase 5 (seed data to test against).
- **DB/API changes:** **API:** P1–P3. **DB:** none.
- **Tests:** API tests on seed data: map payload contents and ordering; search ranking, empty results `200 []`, unknown building `404`, blank `q` `422`; query-count assertion for the map endpoint.
- **Completion criteria:** Endpoints match API.md exactly; map payload < 50 KB for the seed; types regenerated.

---

## Phase 8 — Navigation API

**Goal:** Route calculation and algorithm comparison, end to end on the server.

| ID | Task | Owner |
|---|---|---|
| T8.1 | `TimeEstimator` (walking speed + per-transition penalties from config, D6) | P2 |
| T8.2 | `InstructionGenerator`: START, turn kinds from node angles, stairs/elevator up/down naming the target floor, ARRIVE naming the destination location (uses `destinationLocationId` when given) | P2 (P3 reviews) |
| T8.3 | `NavigationService` request validation: nodes exist, same building, selectable or attached to a location (`INVALID_ROUTE_REQUEST`), source = destination → `alreadyAtDestination` | P2 |
| T8.4 | `POST /api/navigation/route` (N2): load graph → engine → instructions/time → response per API.md; `NO_ROUTE` with reason and `blockedEdgeIds` | P2 |
| T8.5 | `ActiveRouteRegistry` (in memory): register with UUID, replace via `previousRouteId`, find by edge, TTLs (2 h; 2 min if never subscribed) — subscription hook added in Phase 16 | P2 |
| T8.6 | Route history write after `FOUND` (isolated; failure logged, response unaffected) | P2 |
| T8.7 | `GET /api/navigation/algorithms` (N1) and `POST /api/navigation/compare` (N3): both algorithms, trace on first run, 5-run average time, `sameDistance` | P2, P3 |
| T8.8 | Rate limits for N2 (30/min/IP) and N3 (10/min/IP) | P2 |

- **Files:** `backend/…/navigation/`, `backend/…/routing/` (only if a trace detail is missing — needs P3), `docs/`, generated TS types.
- **Prerequisites:** Phases 4, 5, 7.
- **DB/API changes:** **API:** N1–N3. **DB:** writes to `route_history` (existing table).
- **Tests:** Service tests for every PRD §12.3 case through the API (T1–T13); instruction text tests for turn, floor change and arrival; history row written and history failure ignored; registry replace/expire; compare returns two results with equal distance on the seed; performance assertion < 200 ms for route calculation (NFR-PERF-01).
- **Completion criteria:** A cross-floor route on the seed returns correct path, distance, time, floor changes and readable instructions; no-route cases return `200 NO_ROUTE`.

---

## Phase 9 — Frontend Foundation and Shared Components (parallel track)

**Goal:** Design system, layout shells, API client and the shared components every page uses.

| ID | Task | Owner |
|---|---|---|
| T9.1 | Design tokens from DESIGN.md §3–§5 as CSS variables and Tailwind theme (default palette disabled); self-hosted IBM Plex fonts (DD2); reduced-motion support | P1 |
| T9.2 | shadcn/ui primitives added to `components/ui/` and themed with tokens | P1 |
| T9.3 | Layout: TopBar (links, role-based Admin link, account menu), AppShell (map-page layout), PageShell (content layout), skip link, responsive mobile menu | P1 |
| T9.4 | Feedback components: Skeleton, EmptyState, Banner, Toast (+ provider), StatusChip, error boundary per page | P1 |
| T9.5 | Floor components: FloorBadge (all states) and FloorSelector (lift-panel order, keyboard radio group) | P1 |
| T9.6 | Button, SegmentedControl, Card, Dialog, Sheet (mobile snap points), form field anatomy (DESIGN §7.2) | P1 |
| T9.7 | API client: fetch wrapper (`/api`, credentials, timeout 10 s, CSRF header, Problem Details → `ApiError`, 401 handling, retry policy API.md §13.3) and the `{ data, status, error, retry }` hook pattern | P1 |
| T9.8 | `CurrentUserContext` (`/auth/me`; 401 = guest) and `lib/format/` (distance, time, floor labels per DESIGN §13) | P1 |

- **Files:** `frontend/tailwind.config.ts`, `src/styles/`, `public/fonts/`, `src/components/{ui,layout,feedback,floor}/`, `src/lib/{api,auth,format}/`, `src/hooks/`.
- **Prerequisites:** Phase 2 (generated types pipeline); Phase 6 types for `me` (stub until merged).
- **DB/API changes:** None (consumes A4 once available).
- **Tests:** Component tests for each state of each component (default, hover/focus where testable, disabled, loading, error); keyboard behaviour for FloorSelector and SegmentedControl; `ApiError` parsing for every error shape; formatter unit tests; axe checks on a component test page.
- **Completion criteria:** All listed components exist with documented variants, use tokens only, and pass accessibility checks; no raw colours/sizes in components.

---

## Phase 10 — 2D Map Component

**Goal:** The props-only SVG floor-plan map used by Navigate, Explore, Algorithms and Admin preview (IC1).

| ID | Task | Owner |
|---|---|---|
| T10.1 | Write and approve IC1: `FloorPlanMap` props (building, floors, locations, nodes, edges, statuses, route, selected floor, layer toggles, callbacks) in ARCHITECTURE §4.5 | P3 → approved by P1 |
| T10.2 | `lib/map/`: view transform (zoom/pan limits), fit-to-bounds, fit-to-route segment | P3 |
| T10.3 | Base layers: grid, floor slab, rooms (hover/selected), labels with zoom-based visibility | P3 |
| T10.4 | Overlay layers: route line with chevrons and glow, inactive route, blocked edges (dashed + ✕ badge + tooltip), markers (source, destination, elevator, stairs, entrance, facilities), transition badge "To 2 ↑" | P3 |
| T10.5 | Optional layers for Admin/Algorithms: nodes and edges, explored nodes | P3 |
| T10.6 | Interactions: mouse, touch, keyboard (DESIGN §9.3); focusable locations with accessible names; map-pick mode; MapControls (zoom, reset) and Legend popover | P3 |
| T10.7 | Route draw-on animation and floor crossfade respecting reduced motion | P3 |

- **Files:** `frontend/src/components/map2d/`, `src/lib/map/`, custom glyphs in `public/icons/`.
- **Prerequisites:** Phase 9 (tokens, controls); IC1 approved. Uses map payload types from Phase 7 (or a fixture following them).
- **DB/API changes:** None.
- **Tests:** Component tests with a seed-shaped fixture: renders rooms/route/blocked edges per floor; callbacks fire on click/Enter; labels hide at low zoom; reduced motion draws instantly; axe check; no API calls made by the component.
- **Completion criteria:** A demo route (fixture) renders correctly on each floor with keyboard and touch control; component is props-only.

---

## Phase 11 — Auth UI, Landing and 404

**Goal:** First user-facing pages and sign-in.

| ID | Task | Owner |
|---|---|---|
| T11.1 | `/login` page: Log in / Register segmented modes, field validation, all PRD §10.7 states, return to `next` page | P1 |
| T11.2 | Landing `/`: title, description, actions, building cards (or single-building card), static plan preview using `FloorPlanMap` with a fixed sample route, loading/empty/error states | P1 (P3 for preview data) |
| T11.3 | `not-found` page and global states: offline banner, session-expired redirect, not-authorized page | P1 |

- **Files:** `frontend/src/app/{page.tsx,login/,not-found.tsx}`, `src/lib/api/auth*`, `src/lib/api/buildings*`.
- **Prerequisites:** Phases 6, 7, 9 (and 10 for the plan preview; a static placeholder may ship first and be replaced).
- **DB/API changes:** Consumes A1–A4, P1.
- **Tests:** Component tests for each login state; Playwright: register → logged in → logout; wrong password message; landing shows seed building; axe on both pages.
- **Completion criteria:** A guest can register and log in; admin sees the Admin link; landing lists the seed building and links to Navigate.

---

## Phase 12 — Navigate Page

**Goal:** Journeys J1 and J2 complete on desktop and mobile.

| ID | Task | Owner |
|---|---|---|
| T12.1 | `NavigateSessionContext` synced with URL params (building, from, to, floor, preferences, algorithm, view) and session storage for preferences | P1 |
| T12.2 | `useBuildingMap` hook (map payload) and page skeleton with map loading/error states | P1 |
| T12.3 | `LocationSearch` combobox (debounced 250 ms, grouped empty state, highlight, keyboard, states) using P3 search | P1 |
| T12.4 | `EndpointsBlock` (From/To, swap, pick-on-map wired to map-pick mode) | P1 |
| T12.5 | `PreferenceToggles` (wheelchair locks avoid-stairs) and algorithm SegmentedControl | P1 |
| T12.6 | `useRoute` hook and Get route flow (sticky button, out-of-date state per DD4, `previousRouteId`) | P1 |
| T12.7 | `RouteSummary` and `InstructionList` (floor-change chapters, step selection focuses map segment and switches floor) | P1 (P3 for map focus) |
| T12.8 | All Navigate states from DESIGN §8.3 / PRD §10.3 (no route yet, unreachable, no accessible route with "Show route with stairs", already there, errors) and live-region announcements | P1 |
| T12.9 | Responsive layouts: drawer at `bp.lg`, bottom sheet with peek/half/full at `bp.md`/`bp.sm`, collapsing From/To card | P1 |

- **Files:** `frontend/src/app/navigate/`, `src/components/navigation/`, `src/state/`, `src/hooks/{useBuildingMap,useLocationSearch,useRoute}`, `src/lib/api/navigation*`.
- **Prerequisites:** Phases 8, 10, 11.
- **DB/API changes:** Consumes P2, P3, N2.
- **Tests:** Component tests for each component's states; hook tests for state transitions; Playwright **J1** (cross-floor route on phone viewport, < 60 s scripted path) and **J2** (accessible route; no-accessible-route case with elevator unavailable via seed fixture); deep link restores state; Back button works; axe on Navigate.
- **Completion criteria:** A guest finds a cross-floor route with instructions on desktop and a 360 px phone; accessible-mode never shows an inaccessible route; all listed states reachable.

---

## Phase 13 — Explore Page

**Goal:** Journey J4.

| ID | Task | Owner |
|---|---|---|
| T13.1 | `/explore` layout with floor heading, type filter chips, location list (and bottom sheet on mobile) | P1 |
| T13.2 | Location details (popover on desktop, sheet on mobile) with "Navigate here" deep link to Navigate | P1 |
| T13.3 | Explore states (empty floor, empty filter, load errors) | P1 |

- **Files:** `frontend/src/app/explore/`, reused components.
- **Prerequisites:** Phases 10, 12 (shared components and hooks).
- **DB/API changes:** Consumes P2 only.
- **Tests:** Component tests for list/filter states; Playwright: select a location → Navigate opens with destination prefilled; axe.
- **Completion criteria:** Every seed location is listed and reachable via "Navigate here".

---

## Phase 14 — Admin Data Management API

**Goal:** Backend for journey J5 (create/edit/delete buildings, floors, locations, nodes, edges).

| ID | Task | Owner |
|---|---|---|
| T14.1 | List envelope, `limit`/`offset`/`sort` handling and admin DTO variants (`version`, timestamps) — shared helpers | P2 |
| T14.2 | Buildings B1–B4 (duplicate name, `HAS_DEPENDENTS`) | P2 |
| T14.3 | Floors F1–F4 (level/label uniqueness, default elevation, shrink check, dependents) | P2 |
| T14.4 | Nodes G1–G4 (code uniqueness, move/type change re-validation, `deleteEdges` option) | P2 |
| T14.5 | Edges E1–E4 (all graph rules via T5.2, duplicate pair, `blocked`/`available` not settable) | P2 |
| T14.6 | Locations L1–L4 (node on same floor, room code uniqueness, rect inside floor) | P2 |
| T14.7 | Optimistic locking (`VERSION_CONFLICT`) on all PUTs; admin write rate limit (120/min/user) | P2 |
| T14.8 | API documentation and examples for all admin endpoints | P4 |

- **Files:** `backend/…/admin/`, `backend/…/{building,graph}/` services, `docs/`, generated TS types.
- **Prerequisites:** Phases 5 (validator), 6 (ADMIN role).
- **DB/API changes:** **API:** B1–B4, F1–F4, L1–L4, G1–G4, E1–E4. **DB:** none (writes to existing tables). `GRAPH_CHANGED` publication is added in Phase 16.
- **Tests:** For every endpoint: success, `422` per rule, `404`, `409` (duplicate, dependents, version), `401` guest, `403` USER; delete guards; list filters and sort.
- **Completion criteria:** An admin can build a small new floor with nodes, edges and a location purely through the API, and a route to it works (SC-8 backend half).

---

## Phase 15 — Admin Data Management UI

**Goal:** Admin page for J5 (except Closures, which comes in Phase 17).

| ID | Task | Owner |
|---|---|---|
| T15.1 | `/admin` shell: role gate, building selector persisted across tabs, URL-synced tabs, breadcrumbs | P1 |
| T15.2 | `DataTable` component (sticky header, sort, row actions, stacked cards on mobile) | P1 |
| T15.3 | Buildings and Floors tabs: tables + drawer forms + delete dialogs | P1 |
| T15.4 | Locations tab | P1 |
| T15.5 | Graph tab: nodes and edges tables, edge form per DESIGN §7.2 (straight-line minimum hint, Stairs forces inaccessible), read-only map preview highlighting selection | P1 (P3 for preview layers) |
| T15.6 | Server field errors mapped to fields; `VERSION_CONFLICT` and `HAS_DEPENDENTS` dialogs; unsaved-changes guard | P1 |

- **Files:** `frontend/src/app/admin/`, `src/components/admin/`, `src/lib/api/admin*`.
- **Prerequisites:** Phases 11, 14 (and 10 for preview).
- **DB/API changes:** Consumes admin endpoints.
- **Tests:** Component tests for forms (validation, server errors, conflict); Playwright **J5**: admin adds a room with node and edges → it appears in search and is routable (SC-8); non-admin sees not-authorized; axe.
- **Completion criteria:** SC-8 passes end to end.

---

## Phase 16 — Closures, Real-time and Rerouting (backend)

**Goal:** Backend for journey J3: block/unblock, elevator availability, live updates and automatic rerouting.

| ID | Task | Owner |
|---|---|---|
| T16.1 | Approve IC5 (STOMP topics and payloads, API.md §7) | P4 → P1, P2 |
| T16.2 | STOMP configuration: `/ws` native endpoint, origin check, simple in-memory broker, heartbeats, inbound SEND rejection, subscription destination allowlist, connection/subscription/frame limits | P2 |
| T16.3 | Registry subscription lifecycle: subscribe keeps route alive, unsubscribe/disconnect removes it | P2 |
| T16.4 | Closure service + C1 block / C2 unblock (edge flag + obstacle record in one transaction, idempotent) | P2 |
| T16.5 | C3 availability (elevators only) | P2 |
| T16.6 | After-commit pipeline: publish `EDGE_STATUS_CHANGED`; find affected active routes; recompute each with original inputs; history (`was_reroute`); publish `REROUTED` (new routeId) or `NO_ROUTE` (incl. `RECALCULATION_FAILED`); failures isolated | P2 |
| T16.7 | `GRAPH_CHANGED` publication after every admin write (Phase 14 endpoints); edge delete reroutes like a block (AP5) | P2 |
| T16.8 | C4 closures list and C5 obstacle history (list envelope) | P2 |
| T16.9 | Hand-written TS message types in `frontend/src/lib/realtime/types.ts` matching API.md §7.3 | P1 (P4 reviews) |

- **Files:** `backend/…/{closure,realtime,navigation}/`, `backend/…/config/` (WebSocket), `frontend/src/lib/realtime/types.ts`, `docs/`.
- **Prerequisites:** Phases 8 (registry), 14 (admin endpoints).
- **DB/API changes:** **API:** C1–C5, STOMP `/ws` and both topics. **DB:** writes `obstacles`, updates `navigation_edges.blocked/available`; invariant `blocked ⇔ active obstacle` maintained.
- **Tests:** Service tests: block/unblock/idempotency and invariant; reroute finds only affected routes; reroute to `NO_ROUTE`; isolated failure of one reroute. WebSocket integration test: client subscribes, admin blocks edge, client receives `REROUTED` within 3 s (NFR-PERF-05); SEND frame rejected; disallowed destination rejected; bad origin rejected. Auth tests for C1–C5.
- **Completion criteria:** With a STOMP test client subscribed to a seed route, blocking a corridor on that route delivers a new route; blocking the only path delivers `NO_ROUTE`.

---

## Phase 17 — Real-time and Closures (frontend)

**Goal:** Journey J3 complete in the browser, plus the Closures admin tab.

| ID | Task | Owner |
|---|---|---|
| T17.1 | STOMP connection manager (lazy connect, backoff, re-subscribe, status) and `useRouteUpdates` hook | P1 |
| T17.2 | LiveIndicator in TopBar; reconnect → re-fetch map and re-request route with `previousRouteId` | P1 |
| T17.3 | Building status subscription patches map data (`EDGE_STATUS_CHANGED`) and re-fetches on `GRAPH_CHANGED` | P1 |
| T17.4 | Reroute sequence on Navigate (toast, warning strip, blocked pulse, old route ghost, new route draw-on; reduced-motion variant) and rerouted-to-no-route state | P1, P3 |
| T17.5 | Admin **Closures** tab (default tab): status summary, blocked edges and unavailable elevators lists, block dialog (reason, affected count), one-click unblock, availability toggle, obstacle history | P1 |

- **Files:** `frontend/src/lib/realtime/`, `src/hooks/useRouteUpdates`, `src/components/{feedback,navigation,map2d,admin}/`, `src/app/{navigate,admin}/`.
- **Prerequisites:** Phases 12, 15, 16.
- **DB/API changes:** Consumes C1–C5 and STOMP.
- **Tests:** Hook tests with a mocked STOMP client (connect, drop, reconnect, message handling); component tests for reroute states; Playwright **J3** two-browser test: admin blocks a corridor on the user's route → user sees new route within 3 s (SC-5); unreachable case; axe on Closures tab.
- **Completion criteria:** SC-5 passes locally; live indicator reflects a stopped backend and recovers on restart.

---

## Phase 18 — Algorithms Comparison Page

**Goal:** Journey J6.

| ID | Task | Owner |
|---|---|---|
| T18.1 | `/algorithms` layout: From/To and preferences (reused), Run comparison, short algorithm explanations | P1 |
| T18.2 | `AlgorithmResultPanel` and comparison table (metrics, "fewer"/"faster" tags, line style + colour key) | P3 |
| T18.3 | `ExplorationPlayer`: synchronised exploration animation on the map's node/edge layer (DD5 a), Play/Pause/Restart; step-through under reduced motion | P3 |
| T18.4 | Responsive variants (DESIGN §10.3) and page states (before run, running, no path, error) | P1 |

- **Files:** `frontend/src/app/algorithms/`, `src/components/algorithms/`, `src/components/map2d/` (explored layer, if not done in T10.5).
- **Prerequisites:** Phases 8 (N3), 10.
- **DB/API changes:** Consumes N1, N3.
- **Tests:** Component tests for panels and player states; Playwright J6: run comparison on the seed → both panels show equal distance and explored counts; axe.
- **Completion criteria:** Comparison works for any seed pair, animation respects reduced motion.

---

## Phase 19 — 3D View

**Goal:** One basic 3D building view (PRD FR-MAP-03/04), lazily loaded, with 2D fallback.

| ID | Task | Owner |
|---|---|---|
| T19.1 | Extend IC1 for `BuildingScene` (same inputs as `FloorPlanMap`) and approve | P3 → P1 |
| T19.2 | `BuildingScene`: stacked floor slabs at `elevationMeters`, room boxes, floor labels as FloorBadges, focus-floor fading | P3 |
| T19.3 | 3D route path across floors (off-focus floors inactive), blocked edges, markers | P3 |
| T19.4 | Camera controls (rotate, tilt, zoom, pan, reset; keyboard), eased floor focus, reduced-motion behaviour | P3 |
| T19.5 | Integration in Navigate/Explore: 2D/3D toggle, lazy import, WebGL detection, error boundary fallback to 2D | P1 |

- **Files:** `frontend/src/components/map3d/`, `src/app/{navigate,explore}/`.
- **Prerequisites:** Phase 12.
- **DB/API changes:** None.
- **Tests:** Component smoke test (renders without WebGL by falling back); bundle check that the Navigate page's initial load excludes Three.js; manual check of ≥ 30 fps on a mid-range laptop (NFR-PERF-06).
- **Completion criteria:** Toggle to 3D shows the seed building with the route across floors; failure or no WebGL falls back to 2D with the documented notice.

---

## Phase 20 — Hardening

**Goal:** Meet all non-functional requirements before deployment.

| ID | Task | Owner |
|---|---|---|
| T20.1 | Remaining rate limits (P1/P2/P3 reads, WebSocket connections) and RateLimit headers on all limited endpoints | P2 |
| T20.2 | Security headers: CSP (self + WS origin), HSTS, nosniff, referrer policy, frame-ancestors on frontend and backend | P1, P2 |
| T20.3 | Route-history retention job (daily delete > 12 months) | P2 |
| T20.4 | Authorization sweep test: every admin endpoint asserted `401`/`403` (SC-10) | P2 |
| T20.5 | Full accessibility pass: axe on every page; manual keyboard-only and screen-reader runs of J1, J2, J3 (DESIGN §11.6); fixes | P1, P3 |
| T20.6 | States audit: trigger every state in PRD §10 and confirm DESIGN §8 behaviour (SC-9); fix gaps | P1 |
| T20.7 | Performance: route timing (NFR-PERF-01), Lighthouse on Navigate (NFR-PERF-03), search latency (NFR-PERF-04) | P2, P1 |
| T20.8 | Dependency audit clean; remove unused dependencies; logging review (no personal data) | P2, P1 |
| T20.9 | CI: E2E + axe required on PRs to `main` (AD6) | P2 |

- **Files:** Across modules, changes limited to fixes found.
- **Prerequisites:** Phases 12–19.
- **DB/API changes:** None expected.
- **Tests:** As listed; all success-criteria tests runnable in CI.
- **Completion criteria:** SC-1 to SC-4, SC-9, SC-10 pass in CI; SC-5, SC-6, SC-7 pass locally; no serious/critical axe violations.

---

## Phase 21 — Deployment, Backups and MVP Acceptance

**Goal:** The MVP live on public URLs, recoverable, and accepted against PRD §11.4.

| ID | Task | Owner |
|---|---|---|
| T21.1 | Provision managed PostgreSQL: TLS, private access, `nexus_owner`/`nexus_app` roles (DB2), daily backups | P4 |
| T21.2 | Render backend service from Dockerfile: always-on plan (AD3), env vars from API.md §12.2, health check, single instance, `infrastructure/render.yaml` without secrets | P2 |
| T21.3 | Vercel project: env vars, production domain, `/api` rewrite to Render, preview deployments | P1 |
| T21.4 | Verify the real `X-Forwarded-For` chain and set `NEXUS_TRUSTED_PROXY_HOPS` (AP2); verify cookie flags and WebSocket origin in production | P2 |
| T21.5 | `deploy.yml` / platform Git integrations: `main` → production; migration-containing releases take a manual snapshot first | P2 |
| T21.6 | First production deploy with seed enabled (AD5); change admin password from bootstrap value | P2, PO |
| T21.7 | Backup restore test into a scratch DB; run schema validation and all-pairs test against it (DATABASE §11) | P4 |
| T21.8 | Production smoke test of J1 and J3; run SC-5, SC-6 (first-time tester on a phone), SC-7 on production | All |
| T21.9 | README final setup and deployment notes; demo script | P2, PO |

- **Files:** `infrastructure/`, `.github/workflows/deploy.yml`, `README.md`, platform dashboards (no secrets in repo).
- **Prerequisites:** Phase 20.
- **DB/API changes:** Production database created by the existing migrations; no schema change.
- **Tests:** Smoke and acceptance tests listed; restore test.
- **Completion criteria:** All PRD §11.4 success criteria SC-1 to SC-10 demonstrated on the deployed system; backup restore proven; PO signs off the MVP.

---

## 2. Cross-Phase Checkpoints

| Checkpoint | After phase | Check |
|---|---|---|
| **C1 — Engine proven** | 5 | All-pairs and scenario tests green on the seed; this is the project's technical core (Blueprint §18) |
| **C2 — First milestone (Blueprint §18)** | 8 | One building, three floors, working database, working API, Dijkstra/A\* returning valid routes — demo via API tool |
| **C3 — Usable product** | 12 | Guest completes J1/J2 in the browser |
| **C4 — Feature complete** | 19 | J1–J6 working locally |
| **C5 — Release ready** | 20 | NFRs and SC tests met |

At each checkpoint, update document change logs and close or re-plan any blocked tasks.

---

## 3. Risks and Mitigations (planning)

| Risk | Mitigation in this plan |
|---|---|
| Person 3 overload (engine + 2D + 3D + visualiser) | Engine first (Phase 4) while others build platform; 3D placed late (Phase 19) and kept "basic"; Person 1 integrates all map pages |
| Contract drift between frontend and backend | OpenAPI → TS generation with CI diff check from Phase 2; contracts IC1–IC6 approved before dependent work |
| Real-time complexity | Backend reroute pipeline tested with a STOMP test client (Phase 16) before any UI work (Phase 17) |
| Free hosting tiers breaking WebSockets | AD3 confirmed in Phase 0 |
| Seed graph incorrect | Graph validator and all-pairs tests gate the seed (Phase 5) |

---

## 4. Recommended First Task

**T1.1 — Create the repository skeleton.**

Create the `NEXUS-Indoor-Navigation` monorepo with the ARCHITECTURE.md §3 top-level folders (`frontend/`, `backend/`, `database/`, `docs/`, `infrastructure/`, `.github/workflows/`). Add a `.gitignore` that excludes every `.env*` file except `.env.example`, a `LICENSE`, and a `README.md` stub. Put all six project documents and this plan in `docs/`. Everyone works directly on `main` — no feature or `integration` branches (AGENTS.md §12.2); CI runs on every push to `main`.

Why first: it has no technical prerequisites, it unblocks every other Phase 1 task, and it puts the source-of-truth documents where the coding agent will read them. The project owner should work through Phase 0 (fill the roster in T0.1, approve the blocking decisions in T0.2) **at the same time**, because Phase 3 (schema) and Phase 4 (engine) cannot start until D3, D4, D9, DB1 and DB2 are approved.
