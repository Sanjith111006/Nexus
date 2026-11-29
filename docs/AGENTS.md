# AGENTS.md — Rules for Coding Agents Working on NEXUS

These rules apply to every change in this repository, by any AI coding agent or human contributor. Read this file at the start of every task. If a rule here conflicts with a direct instruction from the project owner, follow the owner and note the deviation in the PR description.

---

## 0. Hard Rules (never break these)

1. **Never commit secrets.** No passwords, JWT secrets, database URLs with credentials, API keys or `.env` files. Only `.env.example` with placeholder values.
2. **Never expose secrets client-side.** Nothing secret may use the `NEXT_PUBLIC_` prefix or be referenced from frontend code.
3. **Never compute routes in the frontend.** Spring Boot is the only place routes are calculated (PRD FR-NAV-01).
4. **Never enforce authorization only in the UI.** Every protected operation is checked on the backend.
5. **Never change the database schema outside a new Flyway migration.** Never edit a migration that has been pushed to `main`.
6. **Never add an endpoint, table, column, dependency or page that is not in the project documents** without first updating the relevant document in the same PR and flagging it for approval.
7. **Never make unrelated changes.** No drive-by refactors, reformatting of untouched files, renames or "cleanups" outside the task.
8. **Never delete or weaken tests to make a build pass.**
9. **Never log passwords, tokens, cookies, password hashes, emails or request bodies.**
10. **Never guess when a document is ambiguous on something that affects data, security or contracts** — stop and ask (§13).

---

## 1. Sources of Truth

| Document | Governs | Wins on |
|---|---|---|
| `docs/PRD.md` | What the product does, scope, requirement IDs | Behaviour and scope |
| `docs/DESIGN.md` | Visual design, UX, components, states, accessibility | Appearance and interaction |
| `docs/ARCHITECTURE.md` | Stack, structure, data flow, security model, testing, deployment | How it is built |
| `docs/DATABASE.md` | Tables, columns, constraints, indexes, migrations, seed | Data model |
| `docs/API.md` | Endpoints, payloads, errors, real-time messages, env vars | Contracts |
| `docs/openapi.json` | Generated REST contract | Must equal API.md |
| `AGENTS.md` (this file) | How to work in the codebase; team ownership (§15) | Process, code rules and ownership |

Rules:
- **Order of precedence for conflicts:** PRD (behaviour) → DATABASE / API (contracts) → ARCHITECTURE → DESIGN (appearance) → existing code. Existing code never overrides a document; if code and documents disagree, raise it.
- Items marked **[DECISION]** in any document are **not approved** until the owner confirms. Build the recommended option only if the owner has approved it or the task explicitly says so; otherwise ask.
- Items marked **[FUTURE]** or **Post-MVP** MUST NOT be built unless the task explicitly asks for them.
- Reference requirement IDs (e.g. `FR-NAV-04`, `DD4`, `AP1`) in code comments only where they explain a non-obvious rule, and always in PR descriptions.

---

## 2. Working Process (every task)

1. **Understand the task.** Identify the requirement IDs and documents it touches, and the owner of every module involved (§15).
2. **Inspect before changing.** Read the files you will modify and their neighbours. Search the codebase for existing components, hooks, services, helpers, types and patterns that already do what you need. Check how similar features were built.
3. **Plan the smallest change** that satisfies the requirement and fits existing patterns. Prefer extending over rewriting.
4. **Check contracts.** If the change touches an API payload, database column, STOMP message or shared type, confirm it matches API.md / DATABASE.md. If it doesn't, update the document first (and flag it), then the code.
5. **Implement** following §3–§10.
6. **Test** — add or update tests for the behaviour you changed (§11). Run the relevant test suites, type-checks and linters locally.
7. **Verify** loading, empty and error states for any UI you touched (DESIGN §8, PRD §10).
8. **Review your own diff.** Remove debug code, unused imports, commented-out code and unrelated edits.
9. **Write the PR** (§12.4).

If you cannot run something (e.g. Docker unavailable), say so explicitly in the PR instead of claiming it passed.

---

## 3. Code Quality and Naming

### 3.1 General

- Code must be readable without the author: clear names, small functions, early returns, no clever tricks.
- One responsibility per function/component/class. Split when a unit does two unrelated things, not by line count alone.
- No dead code, no commented-out code, no `TODO` without a linked issue.
- No magic numbers or strings: use named constants, configuration (API.md §12) or design tokens (DESIGN.md).
- Comments explain **why**, not what. Keep them current.
- Match the style of surrounding code. Formatters and linters are the authority: **Prettier + ESLint** (frontend), the project's Java formatter configuration (backend). Don't hand-format against them.

### 3.2 Naming

| Item | Convention | Example |
|---|---|---|
| React components, files | `PascalCase` | `FloorSelector.tsx` |
| Hooks | `useCamelCase` | `useBuildingMap` |
| TS functions, variables | `camelCase` | `formatDistance` |
| TS types / interfaces | `PascalCase`, no `I` prefix | `RouteResponse` |
| Constants | `SCREAMING_SNAKE_CASE` | `SEARCH_DEBOUNCE_MS` |
| Next.js route folders | lowercase | `app/navigate/` |
| Java packages | lowercase feature names | `com.nexus.navigation` |
| Java classes | `PascalCase` with role suffix | `NavigationService`, `EdgeController`, `EdgeRepository`, `CreateEdgeRequest`, `EdgeResponse` |
| Java methods/fields | `camelCase` | `findActiveByEdge` |
| DB tables / columns | `snake_case`, plural tables | `navigation_edges.distance_m` |
| API JSON fields | `camelCase`, units spelled out | `distanceMeters` |
| Enums | `UPPER_SNAKE` values | `ELEVATOR`, `NO_ACCESSIBLE_ROUTE` |
| Error codes | `UPPER_SNAKE` from API.md §4.3 only | `VERSION_CONFLICT` |
| Tests | Describe behaviour | `returnsNoAccessibleRouteWhenOnlyStairsConnectFloors` |

- Use domain words from the documents consistently: **node, edge, location, floor, building, route, closure, obstacle, preferences**. Do not invent synonyms (`vertex`, `room`, `waypoint`, `path segment`) in code identifiers.
- Booleans read as questions: `isBlocked`, `hasDependents`, `selectable` (matching the DB/API field where one exists).

---

## 4. Project and Folder Structure

- Follow the folder structure in **ARCHITECTURE.md §3** exactly. Do not create new top-level folders.
- **Backend is package-by-feature** (`auth`, `user`, `building`, `graph`, `closure`, `navigation`, `admin`, `realtime`, `common`, `config`, `routing`). Put new code in the feature it belongs to.
- **Dependency rules (ARCHITECTURE §3.2) — mandatory:**
  - `routing` imports nothing from Spring, JPA, web, DB, or other `com.nexus` packages.
  - Features call other features only through their **service** classes, never another feature's repository.
  - Controllers: validate → call one service method → map to DTO. No business logic.
  - Entities never leave the service layer.
  - Frontend `map2d`, `map3d` and `algorithms` components never call the API; they receive data via props.
  - `map3d` is loaded lazily; nothing on the 2D path imports Three.js.
- Frontend API calls live only in `src/lib/api/`. Real-time code only in `src/lib/realtime/`.
- Generated files (`src/lib/api/generated/`, `docs/openapi.json`) are never edited by hand.
- Migrations live only in `backend/src/main/resources/db/migration`; seed only in `db/seed`.
- Tests mirror source structure (ARCHITECTURE §3).

---

## 5. Component and Pattern Reuse

- **Search before you build.** Before creating a component, hook, helper, service method or type, look for an existing one. Extend it with a variant/prop/parameter if the need is close.
- **Use DESIGN.md components (§6) by name:** Button, FloorBadge, FloorSelector, LocationSearch, EndpointsBlock, PreferenceToggles, SegmentedControl, RouteSummary, InstructionList, MapControls, Card, DataTable, Dialog, Sheet, Toast, Banner, StatusChip, Skeleton, EmptyState, LiveIndicator, AlgorithmResultPanel. Do not create look-alikes.
- Use **shadcn/ui primitives** in `components/ui/` as the base for interactive components; don't add another UI kit.
- **Styling uses design tokens only** (Tailwind theme from DESIGN.md). No raw hex colours, pixel values, durations or font sizes in components. If a token is missing, add it to DESIGN.md and the theme in the same PR and flag it.
- Every screen state uses the shared **Skeleton / EmptyState / Banner / Toast** components and the `{ data, status, error, retry }` hook pattern (ARCHITECTURE §4.3).
- Backend: reuse the global exception handler, the `common` error model, validation helpers and the Problem Details format. Never build a custom error response in a controller.
- Formatting of distance, time and floor labels goes through `src/lib/format/` only (DESIGN §13).
- Copy a pattern from an existing feature rather than inventing a new one, unless that pattern is documented as wrong.

---

## 6. Dependency Management

- **Default answer to a new dependency is no.** The approved stack is in ARCHITECTURE.md §2.1; the explicitly rejected list is §2.2.
- A new dependency is allowed only when all are true: (1) the need is real and in scope; (2) the platform, existing dependencies or < ~50 lines of clear code can't meet it; (3) it is actively maintained, widely used, appropriately licensed (MIT/Apache/BSD-style) and has no known critical vulnerabilities; (4) ARCHITECTURE.md §2 is updated in the same PR; (5) the PR states why and what alternatives were considered.
- Never add: Lombok, MapStruct, a global state library, a data-fetching library, another UI kit, a map library for 2D, a JWT library other than Spring's, Redis/broker clients, analytics/tracking SDKs (ARCHITECTURE §2.2).
- Pin versions via the lockfile (`package-lock.json`) and Maven `pom.xml`; commit lockfile changes with the dependency change only.
- Dev-only tools go in dev dependencies / test scope.
- Do not upgrade major versions as part of feature work. Upgrades are separate PRs.
- Remove dependencies that become unused in the same PR that stops using them.

---

## 7. Type Safety

### 7.1 TypeScript

- `strict` mode on; do not relax compiler options.
- **No `any`.** Use `unknown` and narrow. `@ts-ignore` / `@ts-expect-error` only with a comment explaining why and a linked issue.
- API request/response types come **only** from the generated OpenAPI types. Never hand-write a type that duplicates an API shape. STOMP message types live in `src/lib/realtime/types.ts`, matching API.md §7.3.
- Model states with discriminated unions (e.g. route `status: 'FOUND' | 'NO_ROUTE'`; hook `status`), and handle every case exhaustively.
- No non-null assertions (`!`) on data from the network or URL; validate and handle the missing case.
- Parse and validate URL search params before use.

### 7.2 Java

- Java 21 features: records for DTOs and engine models, sealed interfaces where a closed set of results helps, enums for every enumerated value (matching DATABASE.md values).
- Request DTOs carry Bean Validation annotations matching API.md §4.4 and DATABASE.md lengths.
- No raw types, no unchecked casts without justification.
- Use `Optional` for "may be absent" return values from repositories/services; never return `null` collections.
- Physical quantities: `BigDecimal` at the persistence boundary (`NUMERIC(8,2)`), `double` inside the routing engine — convert only in `GraphLoader` and mappers.
- Immutable engine models (`Graph`, `RouteResult`) — no setters.

### 7.3 Contracts

- Field names MUST be identical across DB mapping, API DTOs and frontend types (PRD NFR-MNT-02). After changing a DTO: regenerate OpenAPI and frontend types and commit both; CI fails otherwise.

---

## 8. Error Handling

- **Backend:** throw typed domain exceptions carrying an API.md §4.3 code; the global handler converts them to Problem Details. Controllers never catch-and-format.
- Never swallow exceptions silently. Either handle meaningfully, rethrow, or log with context and the request ID.
- Use only error codes listed in API.md §4.3. A new code requires updating API.md.
- `500` responses always use the generic message. Stack traces only in logs.
- Map known database constraint violations by constraint name (DATABASE.md) to `409`/`422`; treat any that reach the handler as a missing service check and log it.
- Secondary work never fails the primary action: history writes, event publishing and individual reroutes are caught, logged and isolated (ARCHITECTURE §13.1).
- "No route" is a successful `200` result, not an exception.
- **Frontend:** every API failure becomes a typed `ApiError` in the fetch wrapper. Components render DESIGN §8 states; never show raw server `detail` from 500s, stack traces, or codes alone.
- Keep user input on failed form submissions; map `errors[]` to fields.
- Error boundaries: one per page, plus one around the 3D map that falls back to 2D.
- No `console.log` left in committed code; `console.error` only inside the central error utilities.

---

## 9. Security and Secrets

- Secrets come only from environment variables (API.md §12). Read them through typed configuration classes; never hard-code defaults for secrets.
- `.env`, `.env.local`, `.env.*` (except `.env.example`) are git-ignored. Check `git status` before committing.
- If you ever see a real secret in the repo, a log, or a test fixture: stop, do not copy it anywhere, and report it so it can be rotated.
- Test data uses obviously fake values (`admin@example.test`, `test-password-123`). Never reuse real credentials.
- Authentication: JWT only in the `nexus_session` HttpOnly cookie. Never put tokens in response bodies, URLs, `localStorage` or `sessionStorage`.
- Every state-changing request from the frontend goes through the fetch wrapper, which adds `X-Requested-With: nexus`.
- Every new admin endpoint needs: URL rule coverage (`/api/admin/**`), a service-level role check, and integration tests for `401` (guest) and `403` (USER).
- Validate all input on the backend, regardless of frontend validation.
- No string-built SQL. Use Spring Data methods or parameterized queries only.
- Request DTOs contain only fields clients may set; never bind request bodies directly to entities. `role`, `blocked`, `available`, `version` semantics are server-controlled as documented.
- No `dangerouslySetInnerHTML`. No `eval` or dynamic code execution.
- STOMP: no inbound `@MessageMapping` handlers; only the two allowed topic patterns (API.md §7).
- Privacy: do not add fields that collect location, IP, device or tracking data (PRD NFR-PRV). Do not add third-party scripts or font CDNs.
- Logs: method, path template, status, duration, request ID, user ID. Nothing else that identifies a person.

---

## 10. Database and API Access

### 10.1 Database

- Only backend repositories access the database. Only services call repositories.
- Schema changes: add a new `V{n}__description.sql` migration that implements DATABASE.md exactly, follow expand → migrate → contract for anything that could break the running version, and update DATABASE.md in the same PR.
- Hibernate `ddl-auto` stays `validate`. Never `update`/`create`.
- Name every constraint and index as in DATABASE.md.
- Avoid N+1 queries: load map and graph data with the planned queries (DATABASE §6.1). Don't add indexes that DATABASE.md doesn't justify; propose them with the query they serve.
- Write operations are transactional in the service layer; publish real-time events and trigger reroutes **after commit**.
- Respect optimistic locking: updates require `version`; conflicts return `409 VERSION_CONFLICT`.
- Enforce service-level graph rules (DATABASE §4.5) before persisting; the database constraints are the backstop.
- Seed changes go in `R__sample_building.sql`, stay idempotent, contain no users, and must still pass the graph validator and all-pairs tests.

### 10.2 API

- Implement endpoints exactly as specified in API.md §5–§7: paths, methods, access level, fields, status codes, error codes, pagination envelope, rate limits.
- No new endpoint, field or message type without updating API.md first (and flagging it).
- Keep conventions: `camelCase` fields, units in names, ISO-8601 UTC timestamps, unknown fields rejected, `Cache-Control: no-store`.
- Frontend calls the API only through `src/lib/api/` functions using generated types; never call `fetch` directly from components.
- Map components receive data via props; pages and hooks fetch.
- Never call external services from the frontend. Any future external call is backend-only and follows API.md §10.3.

---

## 11. Testing

- Every behaviour change ships with tests. Bug fixes start with a failing test that reproduces the bug.
- Follow the test pyramid in ARCHITECTURE §15. Minimum expectations:

| Change | Required tests |
|---|---|
| Routing engine | Unit tests on small graphs for the affected PRD §12.3 cases; keep all-pairs tests green (Dijkstra = A\* distance; wheelchair never uses stairs/inaccessible/unavailable) |
| Service logic | Service tests (Testcontainers) for success and each rule violation |
| Endpoint | API test: success, validation (`422`), not found (`404`), auth (`401`/`403` where relevant), conflict (`409` where relevant); Problem Details shape |
| Migration | Applies on an empty DB in CI; constraint-existence test updated |
| Frontend component | Renders each state it supports: loading, empty, error, success; accessible names present |
| Hook / util | Unit tests including error paths |
| User journey change | Update or add the Playwright test for that journey (J1–J6) and keep axe checks passing |

- Tests are deterministic: no reliance on wall-clock time (inject a clock), random order, or network outside the test containers.
- Use the shared fixtures/builders in `src/test/.../support` and frontend test utilities; don't duplicate setup.
- `routing` line coverage stays ≥ 90%.
- Run before every PR: backend tests, frontend type-check + lint + unit tests, and the OpenAPI/type generation diff check. Run E2E for changes to journeys or the real-time flow.
- Never mark a test skipped/disabled to get green CI. If a test is genuinely wrong, fix it and explain why in the PR.

---

## 12. Documentation and Git Discipline

### 12.1 Documentation

- Update the governing document **in the same PR** as any change to behaviour, contracts, schema, structure, dependencies, tokens or environment variables. Add a row to that document's change log.
- New environment variable → API.md §12 and both `.env.example` files.
- New endpoint/field → API.md (OpenAPI regenerates from code).
- New table/column/index → DATABASE.md.
- New component or token → DESIGN.md.
- Architectural deviation → a short ADR in `docs/decisions/` (context, decision, consequences).
- `README.md` setup steps must keep working; update them if setup changes.
- Public Java service methods and non-trivial TS utilities get a short doc comment when their behaviour isn't obvious from the name.

### 12.2 Branches

- **Everyone works on `main`.** There is a single branch: `main`. This replaces the Blueprint §16 `feature/*` → `integration` → `main` flow.
- **Never create feature branches** (`feature/*`, `fix/*`, `docs/*`, `chore/*` or any other new branch), and never create an `integration` branch. This applies to every team member and every coding agent.
- Before starting work, pull the latest `main`; before pushing, pull again and resolve conflicts locally so `main` always builds and its tests pass.

### 12.3 Commits

- Conventional Commits: `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `build:`, `ci:` with an optional scope: `feat(navigation): add reroute event handling`.
- One logical change per commit; the build passes at each commit where practical.
- Commit message body explains **why** when it isn't obvious; reference requirement IDs (`Implements FR-OBS-05`).
- Don't mix formatting-only changes with logic changes.
- Never rewrite shared history (no force-push to `main`).

### 12.4 Pull requests

- Small and focused: one feature or fix. Split large work into reviewable steps.
- PR description includes: what and why; requirement IDs; documents updated; tests added/run (and anything not run, with reason); screenshots for UI changes (desktop + mobile); migration notes if any; any deviation from documents.
- No unrelated file changes. If you notice an unrelated problem, mention it in the PR or open an issue — don't fix it in this PR.
- Do not modify another owner's module (§15.2) without noting it for that owner's review.
- CI green and one approving review required before merge.

### 12.5 Rewrites

- Do not rewrite working code to a different style or pattern unless the task requires it. Refactors are separate PRs with no behaviour change and full test coverage before and after.

---

## 13. When to Stop and Ask

Stop and ask the owner (don't guess) when:

- A requirement is ambiguous and the choice affects data, security, contracts or user-visible behaviour.
- The task needs something marked **[DECISION]** that hasn't been approved, or **[FUTURE]**.
- Documents contradict each other or the existing code.
- The change requires a new dependency, endpoint, table, column, page, environment variable or external service.
- A migration could lose or rewrite existing data.
- You find a secret, a security hole, or a data-privacy issue.
- Tests fail for reasons unrelated to your change.

When asking, state: what you found, the options, your recommendation, and what is blocked.

---

## 14. Definition of Done

A task is done only when all are true:

- [ ] Implements the referenced requirements exactly; nothing out of scope added.
- [ ] Existing patterns and components reused; no duplicate abstractions.
- [ ] Follows the folder structure and dependency rules.
- [ ] Types strict; no `any`; API types generated and committed.
- [ ] Errors use the standard codes and states; no swallowed exceptions.
- [ ] No secrets in code, config, logs or fixtures; authorization enforced server-side.
- [ ] Loading, empty and error states implemented for touched UI; accessibility rules met (DESIGN §11).
- [ ] Tests added/updated and passing; coverage rules met.
- [ ] Governing documents and change logs updated.
- [ ] Diff contains only related changes; commits follow conventions; PR description complete.
- [ ] Review requested from every module and document owner affected (§15); no integration contract changed without both sides' approval.

---

## 15. Team and Ownership

This section is the **single authoritative record** of who owns what. Other documents point here instead of repeating it. Team members are referred to by role (Person 1–4), not by name; change ownership only by editing this section in a PR approved by the project owner.

### 15.1 Roster

| Role | Owns (summary) |
|---|---|
| **Project owner: Person 3** (approves all [DECISION] items, scope changes, merges to `main`) | PRD.md, final say on conflicts between owners |
| **Person 1 — Frontend Developer** | Next.js app, pages, shared UI components, API client, real-time client, admin UI, frontend deployment |
| **Person 2 — Backend Developer** | Spring Boot application, auth, services, controllers, closures and rerouting, real-time server, backend deployment |
| **Person 3 — Mapping & Algorithms Developer** | Routing engine (Dijkstra, A\*), 2D map, 3D map, algorithm visualiser components |
| **Person 4 — Database & API Developer** | Schema, migrations, seed data, API contracts and documentation, database operations and backups |

### 15.2 Module ownership

The owner is responsible for the module's quality and must review every change to it.

| Area | Path | Owner | Must also review |
|---|---|---|---|
| Pages and routing | `frontend/src/app/` | Person 1 | — |
| Shared UI, layout, feedback, floor, navigation, admin components | `frontend/src/components/{ui,layout,feedback,floor,navigation,admin}/` | Person 1 | — |
| API client and generated types | `frontend/src/lib/api/` | Person 1 | Person 4 (if a contract changes) |
| Real-time client and message types | `frontend/src/lib/realtime/` | Person 1 | Person 2 |
| Hooks, state, formatters, auth context | `frontend/src/{hooks,state}/`, `lib/{format,auth}/` | Person 1 | — |
| Design tokens and Tailwind theme | `frontend/tailwind.config.ts`, `src/styles/` | Person 1 | Person 3 (map tokens) |
| 2D map, 3D map, algorithm visualiser | `frontend/src/components/{map2d,map3d,algorithms}/`, `lib/map/` | Person 3 | Person 1 |
| Backend features | `backend/…/{common,config,auth,user,building,graph,closure,navigation,admin,realtime}/` | Person 2 | — |
| Routing engine | `backend/…/routing/` | Person 3 | Person 2 |
| Routing engine tests | `backend/src/test/…/routing/` | Person 3 | — |
| Migrations | `backend/src/main/resources/db/migration/` | Person 4 | Person 2 |
| Seed data | `backend/src/main/resources/db/seed/` | Person 4 | Person 3 (graph layout) |
| ER diagram, database notes | `database/` | Person 4 | — |
| CI workflows | `.github/workflows/` | Person 2 | Person 1 (frontend jobs) |
| Infrastructure | `infrastructure/`, `backend/Dockerfile` | Person 2 | Person 4 (database config) |
| E2E and accessibility tests | `frontend/e2e/` | Person 1 | Owner of the journey's backend part |

### 15.3 Document ownership

| Document | Owner | Must also review |
|---|---|---|
| `PRD.md` | Project owner | All |
| `DESIGN.md` | Person 1 | Person 3 (map, 3D and visualiser sections) |
| `ARCHITECTURE.md` | Person 2 | Person 3 (routing and map sections), Person 4 (database sections) |
| `DATABASE.md` | Person 4 | Person 2 |
| `API.md`, `docs/api-contracts.md` | Person 4 | Person 1, Person 2 |
| `AGENTS.md` | Project owner | All |
| `README.md` | Person 2 | Person 1 |

### 15.4 Integration contracts (where work crosses owners)

These are the points where one person's work plugs into another's. A contract MUST be agreed in writing (PR to the governing document, approved by both sides) **before** either side builds against it, and any later change needs approval from both sides.

| # | Contract | Provider → Consumer | Defined in | Agree before | Status |
|---|---|---|---|---|---|
| IC1 | Map component inputs and callbacks (`BuildingScene` / `FloorPlanMap` props) | Person 3 → Person 1 | ARCHITECTURE §4.5 | Person 1 builds the Navigate page map area (Roadmap Phase 4) | ✅ **Approved** by the project owner, 2026-11-29 (as written in the governing document) |
| IC2 | Routing engine interface (`PathfindingAlgorithm`, `Graph`, `RouteResult`, `NavigationPreferences`) | Person 3 → Person 2 | ARCHITECTURE §5.2 | Person 2 builds `NavigationService` (Phase 2/3) | ✅ **Approved** by the project owner, 2026-11-29 (as written in the governing document) |
| IC3 | Schema ↔ JPA entities and repositories | Person 4 → Person 2 | DATABASE.md | First migration merged (Phase 3) | ✅ **Approved** by the project owner, 2026-11-29 (as written in the governing document) |
| IC4 | REST contracts (paths, fields, errors) | Person 4 defines, Person 2 implements → Person 1 consumes | API.md, `docs/openapi.json` | Any frontend integration of that endpoint | ✅ **Approved** by the project owner, 2026-11-29 (as written in the governing document) |
| IC5 | Real-time messages (topics, payloads) | Person 4 defines, Person 2 implements → Person 1 consumes | API.md §7 | Reroute work (Phase 6) | ✅ **Approved** by the project owner, 2026-11-29 (as written in the governing document) |
| IC6 | Seed building graph (node layout, coordinates, test scenarios) | Person 3 designs, Person 4 implements | DATABASE.md §10.4 | All-pairs tests are written | ✅ **Approved** by the project owner, 2026-11-29 (as written in the governing document) |

Rules:
- The **provider** proposes the contract; the **consumer** approves it.
- Until a contract is agreed, the consumer works against a clearly marked stub that follows the draft contract — never against a guess.
- Contract changes go in their own PR (document + code + generated types) and are announced to the other owners.

### 15.5 Rules for the coding agent

1. **Before editing, identify the owner** of every file you will touch using §15.2.
2. Work inside the module of the person who gave you the task. If the task needs a change in another owner's module, keep that change minimal, isolate it in its own commit, and state in the PR: "Touches Person N's module: <path> — needs Person N's review."
3. **Never change an integration contract (§15.4) on your own.** Propose the change in the governing document and stop for approval from both sides.
4. Request review from the module owner(s) and any "must also review" people listed for the files and documents you changed.
5. If ownership is unclear, ask the project owner which person to treat as the reviewer.
