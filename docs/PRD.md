# NEXUS — Product Requirements Document (PRD)

**Product:** NEXUS — Intelligent Indoor Navigation & Path Optimization Platform
**Tagline:** Navigate Smarter. Move Faster.
**Document status:** Draft v1.0 — all items in [§14 Decisions Requiring Approval](#14-decisions-requiring-approval) approved by the project owner on 2026-11-29
**Source of truth for:** All implementation work by the coding agent and the four-person team
**Companion document:** `NEXUS_Complete_Project_Blueprint` (technology stack, folder structure, team division, Git workflow)

**Team:** Person 1 — Frontend · Person 2 — Backend · Person 3 — Mapping & Algorithms · Person 4 — Database & API. Full module ownership, document owners, review rules and integration contracts are defined in **`AGENTS.md` §15**, which is authoritative. **Owner of this document:** the project owner (AGENTS.md §15.1).

---

## How to read this document

- **MUST / SHOULD / MAY** follow RFC 2119 meaning: MUST = required for the release it is tagged in; SHOULD = expected unless there is a documented reason not to; MAY = optional.
- Requirement IDs (e.g. `FR-NAV-03`) are stable and should be referenced in commits, PRs, and tests.
- **[ASSUMPTION]** marks something decided by default in the absence of explicit input. Each is reversible.
- **[DECISION]** marks an open question that requires owner approval before the dependent work starts. All are collected in §14.
- Every requirement is tagged **MVP** or **Post-MVP**. Anything not tagged MVP is not to be built in the first release.

---

## 1. Problem, Value Proposition and Target Users

### 1.1 Problem

Large indoor buildings — university campuses, hospitals, offices, malls, stations — are hard to navigate:

- GPS does not work reliably indoors, and outdoor map apps stop at the front door.
- Static "You Are Here" boards are fixed in one place, cannot plan a route, and do not show multi-floor paths.
- Visitors waste time, arrive late, and repeatedly ask staff for directions.
- People with mobility needs cannot easily find a route that avoids stairs or uses a working elevator.
- When a corridor is closed (maintenance, cleaning, emergency), there is no way to tell people the route has changed.
- Building managers have no data on which destinations and corridors are most used.

### 1.2 Value Proposition

NEXUS gives anyone inside a mapped building a correct, step-by-step route from where they are to where they need to go — across floors, around blocked corridors, and respecting accessibility needs — on an interactive map they can understand at a glance. Building administrators get a simple way to keep the map current and see how the building is used.

| For | NEXUS provides |
|---|---|
| Visitors / students / patients | Search a destination, get the shortest valid route with turn-by-turn instructions and estimated time |
| People with mobility needs | Routes that exclude stairs and inaccessible connections and never send them to an unavailable elevator |
| Building administrators | A dashboard to maintain buildings, floors, rooms and the navigation graph, and to block/unblock corridors |
| Technical reviewers / evaluators | A visual comparison of Dijkstra and A\* on the same graph, with measurable metrics |

### 1.3 Target Users (Personas)

| Persona | Description | Primary need |
|---|---|---|
| **P1 — First-time Visitor** | Has never been in the building (new student, patient, guest). Usually on a phone. | "Get me to Room X quickly without asking anyone." |
| **P2 — Regular Occupant** | Student or staff who knows the main areas but not every room. | "Find an unfamiliar room fast; tell me if my usual way is blocked." |
| **P3 — Accessibility User** | Uses a wheelchair, crutches, or a stroller; cannot use stairs. | "Give me a route I can actually complete." |
| **P4 — Building Administrator** | Facilities or IT staff responsible for the building data. | "Keep the map accurate and close corridors when needed." |
| **P5 — Evaluator / Learner** | Faculty, reviewer, or student studying pathfinding. | "See how Dijkstra and A\* differ on a real graph." |

**[ASSUMPTION]** The first deployment targets a single university building (the team's own campus or a fictional sample). Hospitals, airports and malls are long-term markets, not MVP targets.

---

## 2. Core User Journeys

### J1 — Find a route (P1, P2) — MVP

1. User opens NEXUS and lands on the landing page.
2. User selects a building (or is taken to the only building, if only one exists).
3. User opens the Navigate page; the map shows the default floor.
4. User sets a **starting point** (search or click a node/location on the map).
5. User searches for and selects a **destination**.
6. User optionally sets preferences (wheelchair accessible / avoid stairs / prefer elevator) and an algorithm (default A\*).
7. User requests the route.
8. System shows the route highlighted on the map, total distance, estimated time, number of floor changes, and step-by-step instructions.
9. When the route crosses floors, the user can step through the floors; the map switches floor and shows where the transition (stairs/elevator) occurs.

### J2 — Accessible route (P3) — MVP

1. Same as J1, but the user enables **Wheelchair accessible**.
2. System returns a route that uses only accessible connections and only available elevators.
3. If no such route exists, system clearly states that no accessible route is available and does not silently fall back to an inaccessible route.

### J3 — Reroute after a blockage (P2, P4) — MVP

1. A user has an active route displayed.
2. An administrator blocks a corridor (edge) that the route uses.
3. System recalculates the route for the affected user.
4. The user's screen receives the update, shows a notification ("Your route changed: Corridor C is blocked"), and displays the new route.
5. If no alternative exists, the user is told the destination is currently unreachable.

### J4 — Explore a building (P1, P2) — MVP

1. User opens the Explore page.
2. User switches between floors, zooms, pans and (in 3D) rotates the view.
3. User clicks a room to see its name, type and floor, with an option to "Navigate here".

### J5 — Maintain building data (P4) — MVP (basic) / Post-MVP (full editor)

1. Administrator logs in.
2. Administrator opens the Admin page.
3. Administrator creates/edits a building, its floors, locations (rooms), navigation nodes and edges.
4. Administrator blocks/unblocks a corridor, marks an elevator unavailable, or records an obstacle.
5. Changes take effect for new route calculations immediately.

### J6 — Compare algorithms (P5) — MVP (basic)

1. User opens the Algorithms page.
2. User selects source and destination on the building graph.
3. System runs Dijkstra and A\* on the same graph and inputs.
4. System shows, side-by-side: final path, path distance, number of explored nodes, execution time, and an animation of the exploration order.

### J7 — View analytics (P4) — Post-MVP (see §11)

1. Administrator opens the Analytics page.
2. Administrator sees most-requested destinations, most-used corridors, average route distance and algorithm performance over a chosen time range.

---

## 3. User Stories

Acceptance criteria use Given/When/Then. Stories are grouped by epic.

### Epic A — Navigation

| ID | Story | Release |
|---|---|---|
| US-A1 | As a visitor, I want to search for a destination by name so that I don't need to know its room number. | MVP |
| US-A2 | As a visitor, I want to choose my starting point by search or by clicking the map so that I can start from wherever I am. | MVP |
| US-A3 | As a visitor, I want to see the route highlighted on the map so that I can follow it visually. | MVP |
| US-A4 | As a visitor, I want step-by-step instructions, distance and estimated time so that I know what to expect. | MVP |
| US-A5 | As a visitor, I want the route to work across floors using stairs or elevators so that I can reach rooms on other floors. | MVP |
| US-A6 | As a visitor, I want to swap source and destination so that I can plan my return trip in one click. | MVP |
| US-A7 | As a visitor, I want to see an alternative route so that I can choose a different path. | Post-MVP — see [DECISION D7] |

**Acceptance criteria (US-A3/A4/A5):**
- **Given** a valid source and destination in the same building, **when** I request a route, **then** I see an ordered path highlighted on the map, total distance in metres, estimated time, number of floor changes, and an ordered list of instructions.
- **Given** the destination is on a different floor, **when** the route is shown, **then** the instructions include the transition ("Take the elevator to Floor 2") and the map lets me view each floor's segment.
- **Given** source equals destination, **then** I see a message "You are already at your destination" and no route is drawn.

### Epic B — Accessibility

| ID | Story | Release |
|---|---|---|
| US-B1 | As a wheelchair user, I want routes that exclude stairs and inaccessible connections so that I can complete them. | MVP |
| US-B2 | As a user who avoids stairs, I want to exclude stair connections without other restrictions. | MVP |
| US-B3 | As a user, I want to prefer elevators when choosing between otherwise similar routes. | MVP |
| US-B4 | As an accessibility user, I want NEXUS to never route me through an unavailable elevator. | MVP |

**Acceptance criteria:**
- **Given** Wheelchair accessible is on, **then** the returned route contains zero edges marked inaccessible and zero stair edges, and no elevator marked unavailable.
- **Given** no accessible route exists, **then** I see "No accessible route is currently available to this destination" and no inaccessible route is shown in its place.

### Epic C — Obstacles and Rerouting

| ID | Story | Release |
|---|---|---|
| US-C1 | As an admin, I want to block or unblock a corridor so that routes avoid it. | MVP |
| US-C2 | As an admin, I want to mark an elevator unavailable so that no route uses it. | MVP |
| US-C3 | As a user with an active route, I want to be notified and rerouted automatically if my route becomes blocked. | MVP |
| US-C4 | As a user, I want to see blocked corridors on the map so that I understand why my route goes a certain way. | MVP |
| US-C5 | As a registered user, I want to report an obstacle so that admins can review it. | Post-MVP — see [DECISION D5] |

**Acceptance criteria (US-C1/C3):**
- **Given** an edge is blocked, **when** any new route is requested, **then** the route never contains that edge.
- **Given** I have an active route that includes the edge, **when** it is blocked, **then** within 3 seconds I see a notification and the new route (or an "unreachable" message).
- **Given** an edge is unblocked, **then** it becomes available for subsequent route calculations. Active routes are not forcibly changed back.

### Epic D — Exploration and Map

| ID | Story | Release |
|---|---|---|
| US-D1 | As a user, I want to switch floors so that I can see each level. | MVP |
| US-D2 | As a user, I want to zoom and pan the map so that I can see detail. | MVP |
| US-D3 | As a user, I want a 3D view of the building so that I understand how floors relate. | MVP (one basic view) |
| US-D4 | As a user, I want to click a room to see its details and navigate to it. | MVP |

### Epic E — Administration

| ID | Story | Release |
|---|---|---|
| US-E1 | As an admin, I want to log in securely so that only I can change building data. | MVP |
| US-E2 | As an admin, I want to create and edit buildings, floors and locations. | MVP (form-based) |
| US-E3 | As an admin, I want to create and edit navigation nodes and edges, including type, distance, direction and accessibility. | MVP (form-based) |
| US-E4 | As an admin, I want to place nodes visually on a floor plan. | Post-MVP |
| US-E5 | As an admin, I want to delete data safely without breaking the graph (e.g. cannot delete a node used by a location without warning). | MVP |

### Epic F — Algorithm Comparison

| ID | Story | Release |
|---|---|---|
| US-F1 | As an evaluator, I want to run Dijkstra and A\* on the same inputs and see metrics side by side. | MVP |
| US-F2 | As an evaluator, I want to watch the exploration order animated on the graph. | MVP (basic) |
| US-F3 | As an evaluator, I want to control animation speed and step through it. | Post-MVP |

### Epic G — Accounts

| ID | Story | Release |
|---|---|---|
| US-G1 | As a visitor, I want to use navigation without creating an account. | MVP — see [DECISION D1] |
| US-G2 | As a user, I want to register and log in. | MVP |

### Epic H — Analytics

| ID | Story | Release |
|---|---|---|
| US-H1 | As an admin, I want to see the most popular destinations and most used corridors. | Post-MVP — see [DECISION D8] |
| US-H2 | As an admin, I want to see average route distance and algorithm performance over time. | Post-MVP |

---

## 4. Features and Functional Requirements

### 4.1 Building & Floor Data — `FR-BLD`

| ID | Requirement | Release |
|---|---|---|
| FR-BLD-01 | The system MUST list available buildings. | MVP |
| FR-BLD-02 | The system MUST return a building's floors in order (by floor level). | MVP |
| FR-BLD-03 | The system MUST return, in one request, all data needed to draw and navigate a building: floors, locations, nodes, edges, and current blocked/unavailable status. | MVP |
| FR-BLD-04 | Each floor MUST have a level number and a display name (e.g. "Ground", "Floor 1"). | MVP |

### 4.2 Destination Search — `FR-SRCH`

| ID | Requirement | Release |
|---|---|---|
| FR-SRCH-01 | Users MUST be able to search locations within the selected building by name, room code, or category (e.g. "lab", "restroom"). | MVP |
| FR-SRCH-02 | Search MUST be case-insensitive and match partial text (prefix and substring). | MVP |
| FR-SRCH-03 | Results MUST show location name, room code, type, and floor. | MVP |
| FR-SRCH-04 | Results SHOULD appear as the user types, after a short pause (debounced). | MVP |
| FR-SRCH-05 | Fuzzy / typo-tolerant search MAY be added later. | Post-MVP |

### 4.3 Route Calculation — `FR-NAV`

| ID | Requirement | Release |
|---|---|---|
| FR-NAV-01 | The backend MUST be the only component that calculates routes. The frontend MUST NOT compute routes. | MVP |
| FR-NAV-02 | The system MUST support two algorithms: Dijkstra and A\*. Default: **A\***. **[ASSUMPTION]** | MVP |
| FR-NAV-03 | Both algorithms MUST return a route with the same (minimum) total cost for the same inputs. A test MUST enforce this. | MVP |
| FR-NAV-04 | The route response MUST include: ordered list of nodes, total distance (m), estimated time (s), number of floor changes, ordered instructions, and the algorithm used. | MVP |
| FR-NAV-05 | Routes MUST traverse floors only through edges of type `STAIRS` or `ELEVATOR`. | MVP |
| FR-NAV-06 | Routes MUST NOT include any edge that is blocked, or any elevator marked unavailable. | MVP |
| FR-NAV-07 | Directed (one-way) edges MUST only be traversed in their permitted direction. | MVP |
| FR-NAV-08 | When no valid route exists, the system MUST return a clear "no route" result with a reason category (unreachable / no accessible route / invalid input) — not an error crash. | MVP |
| FR-NAV-09 | Estimated time MUST be derived from distance and a fixed walking speed, plus a fixed penalty per floor change. See [DECISION D6]. | MVP |
| FR-NAV-10 | Instructions MUST be generated from the path (turns at junctions, floor transitions, arrival). Instruction text MUST name the floor for every floor change and the destination at the end. | MVP |
| FR-NAV-11 | Users MUST be able to set the source and destination to any **location** or any **node** flagged as selectable (e.g. entrances). | MVP |
| FR-NAV-12 | The system SHOULD offer one alternative route that differs meaningfully from the primary route. | Post-MVP — [DECISION D7] |

### 4.4 Multi-Floor Navigation — `FR-FLR`

| ID | Requirement | Release |
|---|---|---|
| FR-FLR-01 | The map MUST show one floor at a time in 2D, with a floor selector. | MVP |
| FR-FLR-02 | When a route spans floors, the UI MUST indicate which floors the route visits and let the user step to the next/previous segment. | MVP |
| FR-FLR-03 | The map MUST mark the stair/elevator node where the route changes floor. | MVP |
| FR-FLR-04 | Stairs and elevators MUST be modelled as graph edges between nodes on different floors, not only as visual objects. | MVP |

### 4.5 Accessibility Routing — `FR-ACC`

| ID | Requirement | Release |
|---|---|---|
| FR-ACC-01 | **Wheelchair accessible:** route MUST exclude every edge not marked accessible, every stair edge, and every unavailable elevator. | MVP |
| FR-ACC-02 | **Avoid stairs:** route MUST exclude every stair edge. Other edges are unrestricted. | MVP |
| FR-ACC-03 | **Prefer elevator:** when both stairs and elevators could be used, the route SHOULD favour elevators, without making A\* return a different-cost route than Dijkstra. See [DECISION D4]. | MVP |
| FR-ACC-04 | Exclusions MUST be hard filters (edge removed from consideration), not higher costs. | MVP |
| FR-ACC-05 | Preferences MUST be combinable. Wheelchair accessible implies Avoid stairs. | MVP |
| FR-ACC-06 | Preferences SHOULD persist for the session (and for logged-in users, across sessions). | MVP (session) / Post-MVP (account) |

### 4.6 Obstacle & Availability Management — `FR-OBS`

| ID | Requirement | Release |
|---|---|---|
| FR-OBS-01 | Admins MUST be able to block and unblock any edge, with an optional reason. | MVP |
| FR-OBS-02 | Admins MUST be able to mark an elevator edge available/unavailable. | MVP |
| FR-OBS-03 | Blocked status MUST have a single source of truth. See [DECISION D3]. | MVP |
| FR-OBS-04 | Blocked/unavailable status changes MUST apply to all route calculations made after the change. | MVP |
| FR-OBS-05 | When an edge becomes blocked, every user whose active route includes that edge MUST receive a recalculated route via a real-time push. | MVP |
| FR-OBS-06 | Recalculation MUST recompute the full route from the user's original source (or last confirmed position, if available). Incremental algorithms are out of scope. | MVP |
| FR-OBS-07 | Blocked edges MUST be visually distinct on all maps (2D, 3D, algorithm graph). | MVP |
| FR-OBS-08 | Obstacles MAY have an optional expected end time; expiry MAY auto-unblock. | Post-MVP |
| FR-OBS-09 | Registered users MAY submit obstacle reports for admin review. | Post-MVP — [DECISION D5] |

**[ASSUMPTION]** "Active route" means a route currently displayed on a user's open Navigate page with a live real-time connection. Closing the page ends the active route. The backend does not track users' physical positions.

### 4.7 Map Visualization — `FR-MAP`

| ID | Requirement | Release |
|---|---|---|
| FR-MAP-01 | A 2D interactive map MUST show rooms, corridors, stairs, elevators, and the route for the selected floor. | MVP |
| FR-MAP-02 | The 2D map MUST support zoom and pan, by mouse/trackpad and touch. | MVP |
| FR-MAP-03 | A basic 3D view MUST show all floors stacked, with the route visible across floors. | MVP |
| FR-MAP-04 | The 3D view MUST support rotate, zoom and pan, and focusing a single floor. | MVP |
| FR-MAP-05 | The route MUST be drawn as a highlighted line; animated route drawing SHOULD be used. | MVP |
| FR-MAP-06 | Clicking a location MUST show its details and a "Navigate here" action. | MVP |
| FR-MAP-07 | The map component MUST receive all data via inputs from the page and MUST NOT fetch navigation data itself. | MVP |
| FR-MAP-08 | Users MUST be able to toggle between 2D and 3D. Default view: **2D**. **[ASSUMPTION]** | MVP |
| FR-MAP-09 | Detailed 3D building models (e.g. Blender-made) MAY replace the generated geometry later. | Post-MVP |

**[ASSUMPTION]** MVP map geometry (room outlines, corridors) is generated from simple shapes defined in the data (rectangles/polylines per room and corridor), not from imported CAD or architectural files.

### 4.8 Algorithm Comparison — `FR-ALG`

| ID | Requirement | Release |
|---|---|---|
| FR-ALG-01 | The system MUST list supported algorithms. | MVP |
| FR-ALG-02 | The compare function MUST run Dijkstra and A\* on the same graph, source, destination, preferences and edge weights. | MVP |
| FR-ALG-03 | For each algorithm, the result MUST include: path, total distance, number of explored nodes, number of edges in the path, execution time, and the ordered list of explored nodes (for animation). | MVP |
| FR-ALG-04 | The Algorithms page MUST visualise the graph (nodes and edges), source, destination, explored nodes, and final path for each algorithm. | MVP |
| FR-ALG-05 | Execution time MUST be reported clearly as a measurement that varies between runs; the UI SHOULD show an average over several runs. **[ASSUMPTION: 5 runs]** | MVP |
| FR-ALG-06 | Memory usage MAY be reported if practical. | Post-MVP |

### 4.9 Administration — `FR-ADM`

| ID | Requirement | Release |
|---|---|---|
| FR-ADM-01 | Admins MUST be able to create, edit and delete buildings, floors, locations, nodes and edges through forms. | MVP |
| FR-ADM-02 | Edge forms MUST capture: source node, target node, distance, type, direction (one-way/two-way), accessible flag. | MVP |
| FR-ADM-03 | The system MUST validate graph data: edge endpoints exist; distance > 0; stair/elevator edges connect different floors; corridor edges connect nodes on the same floor; no duplicate edges between the same pair in the same direction. | MVP |
| FR-ADM-04 | Deleting a node that is referenced by a location or edges MUST be blocked with a clear explanation, or require explicit confirmation that removes dependent edges. | MVP |
| FR-ADM-05 | The admin page MUST show a list of currently blocked edges and unavailable elevators with one-click unblock. | MVP |
| FR-ADM-06 | Graph data changes MUST take effect for new route calculations without restarting the backend. | MVP |
| FR-ADM-07 | A visual node/edge editor on the floor plan MAY replace forms. | Post-MVP |
| FR-ADM-08 | Bulk import of a building from a file MAY be supported. | Post-MVP |

### 4.10 Authentication — `FR-AUTH`

| ID | Requirement | Release |
|---|---|---|
| FR-AUTH-01 | Users MUST be able to register with name, email and password, and log in with email and password. | MVP |
| FR-AUTH-02 | Passwords MUST be stored only as a strong one-way hash. | MVP |
| FR-AUTH-03 | All admin functions MUST require an authenticated user with the Admin role, enforced on the backend. | MVP |
| FR-AUTH-04 | New registrations MUST receive the User role. Admin accounts MUST be created by seed/config or by an existing admin, never by self-registration. | MVP |
| FR-AUTH-05 | Session mechanism: token-based authentication. See [DECISION D2]. | MVP |
| FR-AUTH-06 | Password reset, email verification and social login are out of scope for MVP. | Post-MVP |

### 4.11 Route History — `FR-HIST`

| ID | Requirement | Release |
|---|---|---|
| FR-HIST-01 | Every successful route calculation MUST be recorded (building, source, destination, algorithm, preferences, distance, full path, timestamp, user if logged in). | MVP (recording only) |
| FR-HIST-02 | Route history MUST NOT store anything beyond the above (no device identifiers, no IP addresses in this table). | MVP |
| FR-HIST-03 | Users MAY view their own recent routes. | Post-MVP |

Recording in MVP ensures analytics (Post-MVP) has data to work with from day one.

---

## 5. Non-Functional Requirements

### 5.1 Performance

| ID | Requirement |
|---|---|
| NFR-PERF-01 | Route calculation (server-side, excluding network) MUST complete in **< 200 ms** for graphs up to 1,000 nodes; MVP graph is 20–30 nodes. |
| NFR-PERF-02 | Route request round trip (click → route drawn) SHOULD be **< 1.5 s** on a typical 4G connection. |
| NFR-PERF-03 | Navigate page initial load SHOULD be interactive in **< 3 s** on a mid-range phone over 4G. |
| NFR-PERF-04 | Search results SHOULD appear in **< 500 ms** after the user stops typing. |
| NFR-PERF-05 | Reroute push MUST reach affected open clients within **3 s** of an admin blocking an edge. |
| NFR-PERF-06 | The 3D view SHOULD render at ≥ 30 fps on a mid-range laptop for the MVP building. |

### 5.2 Reliability and Correctness

| ID | Requirement |
|---|---|
| NFR-REL-01 | Routing correctness is the highest-priority quality attribute. A visually polished but incorrect route is a release blocker. |
| NFR-REL-02 | The A\* heuristic MUST never overestimate the remaining cost under the edge cost model in use, so A\* and Dijkstra return equal-cost routes. |
| NFR-REL-03 | If the real-time connection drops, the client MUST attempt to reconnect automatically and, on reconnect, re-request the current route. |
| NFR-REL-04 | A failure in the 3D view MUST NOT prevent 2D navigation from working. |

### 5.3 Security

| ID | Requirement |
|---|---|
| NFR-SEC-01 | All traffic MUST use HTTPS in deployed environments. |
| NFR-SEC-02 | Authorization MUST be enforced on the backend for every protected operation; hiding UI elements is not sufficient. |
| NFR-SEC-03 | All input MUST be validated on the backend (types, ranges, existence of referenced IDs). |
| NFR-SEC-04 | Secrets (DB credentials, signing keys) MUST be supplied by environment variables and MUST NOT be committed. |
| NFR-SEC-05 | Login MUST be rate-limited to slow down password guessing. **[ASSUMPTION: 5 failed attempts per 15 minutes per account]** |
| NFR-SEC-06 | Allowed cross-origin callers MUST be restricted to the NEXUS frontend domain(s). |

### 5.4 Usability and Accessibility

| ID | Requirement |
|---|---|
| NFR-UX-01 | All pages MUST be responsive from 360 px (phone) to 1920 px (desktop). Navigate MUST be fully usable on a phone. |
| NFR-UX-02 | The UI SHOULD meet WCAG 2.1 AA for colour contrast, keyboard navigation, focus visibility and form labels. |
| NFR-UX-03 | Route instructions MUST be available as text, not only as map graphics, so screen-reader users can follow them. |
| NFR-UX-04 | Route state (blocked, accessible, route path) MUST NOT be conveyed by colour alone — use icons, patterns or labels as well. |
| NFR-UX-05 | Animations MUST respect the operating system's "reduce motion" setting. |
| NFR-UX-06 | Visual direction: dark navy backgrounds, cyan/electric-blue accents, glass panels, glowing route lines — per the Blueprint colour palette. |

### 5.5 Maintainability

| ID | Requirement |
|---|---|
| NFR-MNT-01 | Database changes MUST be made only through versioned migrations. |
| NFR-MNT-02 | Field names MUST be identical across database-facing contracts, API responses and frontend types (e.g. never `destinationId` on one side and `destinationNodeId` on the other). |
| NFR-MNT-03 | API contracts MUST be documented and kept in the shared docs folder; interactive API documentation MUST be generated from the backend. |
| NFR-MNT-04 | Routing algorithms MUST have automated unit tests covering every case in §12.3. |
| NFR-MNT-05 | Over-engineering guard: no caching layer, message broker, spatial database extension or microservice split until a measured need exists. |

### 5.6 Compatibility

| ID | Requirement |
|---|---|
| NFR-CMP-01 | Supported browsers: latest two versions of Chrome, Edge, Firefox, Safari (desktop and mobile). |
| NFR-CMP-02 | 3D view requires WebGL; if unavailable, the 3D toggle MUST be disabled with an explanation and 2D used. |

### 5.7 Privacy

| ID | Requirement |
|---|---|
| NFR-PRV-01 | The system MUST NOT collect the user's physical location. Users choose their starting point manually. |
| NFR-PRV-02 | Analytics MUST be shown in aggregate only; admins MUST NOT see individual users' route histories in MVP. |

---

## 6. Pages / Screens

| # | Page | Route | Access | Release | Purpose |
|---|---|---|---|---|---|
| 1 | Landing | `/` | Public | MVP | Introduce NEXUS, select building, entry to Navigate / Explore |
| 2 | Navigate | `/navigate` | Public | MVP | Main route planner |
| 3 | Explore | `/explore` | Public | MVP | Browse floors and rooms |
| 4 | Algorithms | `/algorithms` | Public | MVP | Dijkstra vs A\* comparison |
| 5 | Login / Register | `/login` | Public | MVP | Authentication (register as a tab/mode on the same page) |
| 6 | Admin | `/admin` | Admin | MVP | Manage building data and blockages |
| 7 | Analytics | `/analytics` | Admin | Post-MVP | Usage statistics |
| 8 | Not Found | any unknown route | Public | MVP | Friendly 404 with link home |

### 6.1 Landing (`/`)
- Product name, tagline, one-sentence description.
- Building selector (list of buildings). If only one building exists, show it as the default with a "Start navigating" button.
- Primary actions: **Navigate**, **Explore**. Secondary: **Compare algorithms**.
- Login link in the header.

### 6.2 Navigate (`/navigate`)
Layout (desktop):
- **Top bar:** building name/selector, floor selector, 2D/3D toggle, login/profile.
- **Left panel:** "From" field, "To" field (both searchable), swap button, preferences (Wheelchair accessible, Avoid stairs, Prefer elevator), algorithm selector (A\* default), **Get route** button.
- **Centre:** interactive map.
- **Right panel (after route):** distance, estimated time, floor changes, ordered instructions; clicking an instruction focuses that segment on the map; floor segment stepper.
- **Notifications:** toast/banner for reroute events.

Layout (mobile): map full-screen; search and preferences in a top collapsible sheet; route details in a bottom sheet.

Deep link: the page SHOULD accept building, source and destination in the URL so a route can be shared (e.g. a QR code at an entrance pre-filling the source). **[ASSUMPTION]** URLs contain only IDs, never personal data.

### 6.3 Explore (`/explore`)
- Floor selector, 2D/3D toggle, map.
- Location list for the current floor, filterable by type.
- Location details panel with "Navigate here" (opens Navigate with destination pre-filled).

### 6.4 Algorithms (`/algorithms`)
- Graph view of the building (nodes and edges, blocked edges marked).
- Source and destination pickers; preferences.
- **Run comparison** button.
- Two side-by-side panels (Dijkstra | A\*): animated exploration, final path, metrics (distance, explored nodes, path edges, average execution time).
- Short explanation of each algorithm (2–3 sentences each).

### 6.5 Login / Register (`/login`)
- Email, password; Register mode adds name and password confirmation.
- After login, return the user to the page they came from.

### 6.6 Admin (`/admin`)
Sections (tabs):
- **Buildings** — list, create, edit, delete.
- **Floors** — per building; list, create, edit, delete.
- **Locations** — per floor; name, room code, type, linked node.
- **Graph** — nodes (code, floor, coordinates, type, selectable flag) and edges (source, target, distance, type, direction, accessible). Show a read-only map preview of the selected floor.
- **Closures** — currently blocked edges and unavailable elevators; block/unblock with reason.

### 6.7 Analytics (`/analytics`) — Post-MVP
- Date range filter.
- Top destinations, most-used corridors, average route distance, algorithm usage and average execution time.

---

## 7. Roles and Permissions

| Capability | Guest (not logged in) | User | Admin |
|---|:-:|:-:|:-:|
| View landing, buildings, floors, maps | ✅ | ✅ | ✅ |
| Search destinations | ✅ | ✅ | ✅ |
| Calculate routes (all preferences) | ✅ ¹ | ✅ | ✅ |
| Receive live reroute updates | ✅ ¹ | ✅ | ✅ |
| Use algorithm comparison | ✅ ¹ | ✅ | ✅ |
| Register / log in | ✅ | — | — |
| Saved preferences across sessions | ❌ | Post-MVP | Post-MVP |
| Report an obstacle | ❌ | Post-MVP ² | ✅ |
| Create/edit/delete buildings, floors, locations, nodes, edges | ❌ | ❌ | ✅ |
| Block/unblock edges; set elevator availability | ❌ | ❌ | ✅ |
| View analytics | ❌ | ❌ | ✅ (Post-MVP) |
| Manage other users / assign Admin role | ❌ | ❌ | Post-MVP ³ |

¹ [DECISION D1] — Recommended: navigation is public. Requiring login would block the primary persona (first-time visitor).
² [DECISION D5]
³ MVP: admin accounts are created via seed data / configuration only.

**[ASSUMPTION]** Admins manage all buildings. Per-building admin scoping is Post-MVP.

---

## 8. Data Requirements

This section defines **what** must be stored and the rules on it. Exact column types, naming and migrations are owned by the Database & API role and must follow these rules.

### 8.1 Entities

#### User
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | Primary key |
| name | ✅ | |
| email | ✅ | Unique, case-insensitive |
| password hash | ✅ | Never the plain password |
| role | ✅ | `USER` or `ADMIN` |
| created at | ✅ | |

#### Building
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | |
| name | ✅ | |
| description | | |
| address | | Free text |
| created/updated at | ✅ | |

#### Floor
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | |
| building | ✅ | Belongs to one building |
| level | ✅ | Integer; unique within building; used for ordering and vertical position (0 = ground) |
| name | ✅ | Display name |
| height (m) | ✅ | Vertical position used for 3D and heuristic. **[ASSUMPTION: default 4 m per level]** |
| outline / dimensions | ✅ | Simple floor boundary for drawing |

#### Location (room / facility)
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | |
| floor | ✅ | |
| name | ✅ | e.g. "Computer Networks Lab" |
| room code | | e.g. "301" — searchable |
| type | ✅ | One of: `ROOM`, `LAB`, `OFFICE`, `CLASSROOM`, `RESTROOM`, `FACILITY`, `ENTRANCE`, `OTHER` **[ASSUMPTION — confirm list]** |
| node | ✅ | The navigation node used to route to/from this location |
| shape | ✅ | Simple rectangle/polygon for drawing on the floor |
| description | | |

#### Navigation Node
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | See [DECISION D9] on ID format |
| code | ✅ | Human-readable, unique within building (e.g. `ENTRANCE_01`) |
| floor | ✅ | |
| x, y | ✅ | Metres, relative to the floor origin. Same coordinate system on every floor of a building. |
| type | ✅ | `ENTRANCE`, `JUNCTION`, `CORRIDOR`, `ROOM_DOOR`, `STAIRS`, `ELEVATOR` |
| selectable | ✅ | Whether users can pick it directly as a source/destination |

The node's vertical position (z) is derived from its floor's height, not stored separately.

#### Navigation Edge
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | |
| source node | ✅ | |
| target node | ✅ | |
| distance (m) | ✅ | > 0. MUST be ≥ the straight-line 3D distance between its nodes (keeps A\* correct). |
| type | ✅ | `CORRIDOR`, `STAIRS`, `ELEVATOR`, `DOOR` |
| bidirectional | ✅ | `true` = two-way; `false` = one-way source → target |
| accessible | ✅ | Wheelchair accessible. Defaults: corridor/elevator/door = true, stairs = false (always false, cannot be overridden). |
| available | ✅ | For elevators: operating or not. Default true. |
| blocked | ✅ | See [DECISION D3] |
| blocked reason | | Shown to users on the map |

**Graph rules (validated on write — FR-ADM-03):**
1. Corridor and door edges connect two nodes on the **same** floor.
2. Stair and elevator edges connect nodes on **different** floors of the **same** building, and both endpoints must be of the matching node type.
3. No duplicate edge between the same ordered pair.
4. No edge from a node to itself.
5. Every location's node must exist on the location's floor.

#### Obstacle (closure record)
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | |
| edge | ✅ | The edge affected |
| reason | | |
| created by | ✅ | Admin user |
| created at | ✅ | |
| resolved at | | Null while active |

See [DECISION D3] for how this relates to the edge `blocked` field.

#### Route History
| Field | Required | Notes |
|---|:-:|---|
| id | ✅ | |
| building | ✅ | |
| user | | Null for guests |
| source node, destination node | ✅ | |
| algorithm | ✅ | |
| preferences | ✅ | The three flags |
| path | ✅ | Ordered list of node IDs — required for corridor-usage analytics |
| distance, estimated time | ✅ | |
| execution time | ✅ | |
| was reroute | ✅ | Whether this came from an automatic recalculation |
| created at | ✅ | |

### 8.2 Relationships

- Building 1 — many Floors
- Floor 1 — many Locations
- Floor 1 — many Navigation Nodes
- Location — exactly one Navigation Node
- Navigation Node — many Edges (as source or target)
- Edge 1 — many Obstacle records (history); at most one active
- User 1 — many Route History records (optional)
- Building 1 — many Route History records

### 8.3 Seed Data (MVP)

The MVP MUST ship with one sample building:
- 3 floors (Ground, Floor 1, Floor 2)
- 20–30 navigation nodes
- At least: 2 entrances, 1 elevator shaft (one node per floor), 2 staircases (one node per floor each), 10+ named locations including restrooms and labs
- At least one one-way corridor
- At least one corridor whose blocking forces a longer route, and at least one whose blocking makes a destination unreachable (for testing)
- One admin account and one normal user account, with credentials supplied via environment configuration, not hard-coded

**[ASSUMPTION]** Sample building is fictional unless the team supplies real floor plans for its own campus. If real plans are used, confirm the institution permits publishing them. → [DECISION D10]

### 8.4 Data Retention

- Route history: retained **12 months**, then deleted. **[ASSUMPTION]**
- Obstacle records: retained indefinitely (small volume, useful history).
- Deleting a user removes their link from route history (history becomes anonymous) rather than deleting the records.

---

## 9. Integrations

| Integration | Purpose | Release | Notes |
|---|---|---|---|
| Frontend ↔ Backend REST API | All data reads, writes, route requests | MVP | Contract-first; documented before frontend integration |
| Frontend ↔ Backend real-time channel (WebSocket/STOMP) | Push reroutes and blocked-edge changes | MVP | See below |
| Backend ↔ PostgreSQL | Persistence | MVP | Managed PostgreSQL in deployment |
| Interactive API docs (OpenAPI/Swagger) | Developer reference and manual testing | MVP | Generated from backend; disabled or protected in production **[ASSUMPTION]** |
| Hosting: frontend (Vercel), backend (Render or Railway), managed PostgreSQL | Deployment | MVP | Choice between Render and Railway → [DECISION D11] |
| BLE beacons / Wi-Fi positioning | Automatic user location | Out of scope | |
| AR navigation, digital twin, occupancy/crowd data | | Out of scope | |
| Email service (password reset, verification) | | Post-MVP | |
| Third-party analytics / tracking scripts | | Not planned | Avoid for privacy |

### 9.1 Real-time behaviour

- When a client displays a route, it subscribes to updates for that route.
- **[ASSUMPTION]** The backend keeps an in-memory list of active routes (route ID → path edges, source, destination, preferences). Restarting the backend clears it; clients re-register on reconnect (NFR-REL-03).
- When an edge is blocked or an elevator becomes unavailable, the backend:
  1. updates the stored status,
  2. finds active routes containing that edge,
  3. recalculates each,
  4. pushes the new route (or a "no route" result) to each affected subscriber,
  5. broadcasts the edge status change to everyone viewing that building so maps update.
- Unblocking broadcasts the status change only; it does not alter active routes.

### 9.2 API surface (summary)

The Blueprint §9 lists the initial endpoints (auth, buildings/floors/locations/map, navigation route/compare/algorithms, obstacles and edge block/unblock, admin create). The Database & API role MUST extend them with:
- update and delete for every admin entity (FR-ADM-01),
- elevator availability change (FR-OBS-02),
- a defined compare response containing the fields in FR-ALG-03,
- a defined "no route" response (FR-NAV-08),
- a single consistent error format: machine-readable error code, human-readable message, and per-field validation errors where relevant.

Alternatives endpoint is Post-MVP (FR-NAV-12).

---

## 10. Loading, Empty and Error States

Every screen MUST handle all three. Standard rules:
- **Loading:** show skeletons for panels/lists and a spinner overlay for the map; show a spinner on buttons that triggered an action and disable them until the action completes. Never show a blank screen.
- **Empty:** explain why it is empty and offer the next action.
- **Error:** plain-language message, what the user can do, and a **Retry** where retrying makes sense. Never show stack traces or raw server messages.

### 10.1 Global

| Situation | Behaviour |
|---|---|
| Backend unreachable | Full-width banner: "Can't reach NEXUS servers. Check your connection." with Retry. Cached page content stays visible. |
| Real-time connection lost | Small indicator "Live updates paused — reconnecting…". On reconnect, indicator clears and active route is re-requested. |
| Session expired | Redirect to login with message "Your session expired. Please log in again." and return to the original page after login. |
| Not authorized (non-admin opens /admin) | "You don't have access to this page." with link to home. |
| Unknown URL | 404 page with link home. |
| Unexpected error | "Something went wrong." with Retry and a reference code. |

### 10.2 Landing

| State | Behaviour |
|---|---|
| Loading buildings | Skeleton cards |
| No buildings | "No buildings are available yet." Admins additionally see "Add a building" link. |
| Load failed | Error with Retry |

### 10.3 Navigate

| State | Behaviour |
|---|---|
| Building/map loading | Map skeleton + spinner; left panel inputs disabled |
| Map load failed | "Couldn't load the building map." Retry |
| 3D unavailable (no WebGL) | 3D toggle disabled with tooltip; 2D remains |
| 3D failed to render | Automatic fallback to 2D with notice |
| No route yet | Right panel: "Choose a start and destination to get directions." |
| Search typing | Inline spinner in the field |
| Search no results | "No places match '…'. Try a room number or a different name." |
| Search failed | "Search isn't working right now." Retry |
| Route calculating | Get route button shows spinner; previous route dimmed |
| Missing source or destination | Inline field message; button disabled |
| Source = destination | "You're already there." |
| No route — unreachable | "No route is available to this destination right now." + list blocked edges on the map |
| No route — accessibility | "No accessible route is available. [Show route with stairs]" — the alternative is shown only if the user chooses it |
| Route calculation failed | "Couldn't calculate a route." Retry |
| Rerouted | Banner: "Route updated — [Corridor name] is closed." New route animates in; old route briefly shown faded |
| Rerouted to no-route | Banner: "Your route is now blocked and no alternative is available." Old route shown with the blocked part marked |

### 10.4 Explore

| State | Behaviour |
|---|---|
| Floor has no locations | "No places on this floor yet." |
| Location filter has no results | "No [type] on this floor." with Clear filter |

### 10.5 Algorithms

| State | Behaviour |
|---|---|
| Graph loading | Graph skeleton |
| Before run | Panels show "Pick a start and end, then run the comparison." |
| Running | Both panels show progress; Run button disabled |
| No path | Both panels show "No path exists" and still report explored-node counts |
| Failed | Error with Retry |

### 10.6 Admin

| State | Behaviour |
|---|---|
| List loading | Table skeleton |
| Empty list | "No floors yet. Add the first floor." with primary button |
| Validation error | Field-level messages from backend validation (e.g. "Stairs must connect different floors") |
| Save in progress | Save button spinner; form disabled |
| Save succeeded | Success toast; list updates |
| Save failed | Toast with reason; form keeps the user's input |
| Delete | Confirmation dialog naming the item and its dependents; success/failure toast |
| Block/unblock | Confirmation dialog for block (shows how many active routes will be recalculated, if known); success toast |
| No closures | "All corridors are open." |

### 10.7 Login / Register

| State | Behaviour |
|---|---|
| Submitting | Button spinner; inputs disabled |
| Wrong credentials | "Email or password is incorrect." (do not reveal which) |
| Email already registered | "An account with this email already exists." |
| Too many attempts | "Too many attempts. Try again in a few minutes." |
| Weak password | Inline rule message. **[ASSUMPTION: minimum 8 characters]** |

---

## 11. MVP Scope, Out of Scope and Success Criteria

### 11.1 MVP — In Scope

1. One building, three floors, 20–30 nodes, seed data per §8.3.
2. Public destination search (name, room code, type).
3. Route calculation with Dijkstra and A\* (A\* default), multi-floor via stairs and elevators, one-way edges.
4. Distance, estimated time, floor changes and text instructions.
5. 2D interactive map (zoom, pan, floor switch, route highlight, blocked edges shown).
6. One basic 3D view of the stacked floors with the route.
7. Explore page.
8. Accessibility preferences: wheelchair accessible, avoid stairs, prefer elevator.
9. Admin login; form-based CRUD for buildings, floors, locations, nodes, edges; graph validation.
10. Admin block/unblock corridors and set elevator availability.
11. Automatic rerouting of active routes with real-time push and user notification.
12. Algorithm comparison page with metrics and basic exploration animation.
13. User registration and login.
14. Route history recording (no UI).
15. All loading, empty and error states in §10.
16. Deployed frontend, backend and database, reachable via public URL.

### 11.2 Post-MVP (planned, not now)

- Alternative routes (FR-NAV-12)
- Analytics page (J7, US-H1/H2)
- User obstacle reports with admin review (FR-OBS-09)
- Obstacle expiry times (FR-OBS-08)
- Visual graph editor and bulk import (FR-ADM-07/08)
- Saved preferences and personal route history for logged-in users
- Animation speed controls and step-through in Algorithms page
- Password reset, email verification
- Multiple admins with per-building scope; admin user management
- Detailed 3D models

### 11.3 Out of Scope (not planned)

- Automatic indoor positioning (BLE beacons, Wi-Fi, GPS, camera)
- Augmented-reality navigation
- Digital twin integration
- Crowd-aware routing, real-time occupancy, predictive congestion
- Outdoor navigation between buildings
- Native mobile apps (the web app is responsive instead)
- Voice guidance
- Multi-language support **[ASSUMPTION: English only for MVP]**
- Importing CAD/BIM/architectural files
- Caching layers, message brokers, spatial DB extensions, microservices (NFR-MNT-05)

### 11.4 Success Criteria (MVP acceptance)

The MVP is accepted when **all** of the following are demonstrated on the deployed system:

| # | Criterion | Measure |
|---|---|---|
| SC-1 | Routing correctness | 100% of the routing test cases in §12.3 pass in automated tests |
| SC-2 | Algorithm agreement | Dijkstra and A\* return identical total distances for every source/destination pair in the seed building (all pairs tested automatically) |
| SC-3 | A\* efficiency | Averaged over all pairs in the seed building, A\* explores fewer nodes than Dijkstra |
| SC-4 | Accessibility | Zero wheelchair-mode routes contain a stair edge, inaccessible edge or unavailable elevator (all pairs tested automatically) |
| SC-5 | Rerouting | In a demo with two browsers, blocking an edge on the admin screen updates the other browser's route within 3 s |
| SC-6 | End-to-end journey | A first-time tester completes J1 (find a cross-floor route) on a phone without help in under 60 s |
| SC-7 | Performance | NFR-PERF-01 and NFR-PERF-02 met on the deployed system |
| SC-8 | Admin journey | An admin adds a new room with its node and edges, and it is immediately searchable and routable |
| SC-9 | States | Every state listed in §10 can be triggered and shows the specified behaviour |
| SC-10 | Security | Non-admin and guest requests to every admin operation are rejected by the backend |

---

## 12. Rules for the Routing Engine (Reference for Implementation and Tests)

### 12.1 Edge cost model
- Base cost of an edge = its distance in metres.
- Excluded edges (blocked, unavailable, or filtered by preferences) are removed from the search, not penalised.
- "Prefer elevator" handling → [DECISION D4]. Whatever is chosen MUST keep all effective costs ≥ the straight-line distance used by the A\* heuristic.

### 12.2 Heuristic
- A\* uses straight-line 3D distance between the current node and the destination (x, y from node, z from floor height).
- Because every edge distance is ≥ the straight-line distance between its endpoints (§8.1 rule), the heuristic never overestimates.

### 12.3 Mandatory test cases

| # | Case | Expected |
|---|---|---|
| T1 | Same-floor route | Shortest valid path |
| T2 | Cross-floor route | Uses exactly the needed stair/elevator transitions |
| T3 | Blocked edge on shortest path | Next-shortest valid path, never using the blocked edge |
| T4 | Destination unreachable due to blockage | "No route — unreachable" |
| T5 | Wheelchair mode | No stairs, no inaccessible edges, no unavailable elevators |
| T6 | Wheelchair mode, only stairs connect floors | "No route — no accessible route" |
| T7 | Avoid stairs | No stair edges; other inaccessible edges allowed |
| T8 | Elevator unavailable | Uses stairs (normal mode) or returns no accessible route (wheelchair mode) |
| T9 | One-way edge | Traversed only in allowed direction |
| T10 | Invalid source/destination ID | Validation error |
| T11 | Source = destination | Zero-length result, handled per §10.3 |
| T12 | Source and destination in different buildings | Validation error |
| T13 | Dijkstra vs A\* | Equal total distance; metrics returned for both |

---

## 13. Assumptions Register

| # | Assumption | Impact if wrong |
|---|---|---|
| A1 | First deployment is a single university building | Low — data model already supports multiple buildings |
| A2 | Users set their starting point manually; no positioning | High — positioning would be a major new capability |
| A3 | A\* is the default algorithm | Low |
| A4 | 2D is the default map view; 3D is optional | Low |
| A5 | Map geometry is simple shapes defined in data, not imported plans | Medium — imports would add significant work |
| A6 | "Active route" = open Navigate page with live connection; tracked in backend memory | Medium |
| A7 | Admins manage all buildings; created via seed/config only | Low |
| A8 | Floor height default 4 m | Low |
| A9 | Location type list as in §8.1 | Low |
| A10 | Execution time averaged over 5 runs on the compare page | Low |
| A11 | Route history kept 12 months | Low |
| A12 | English only | Low |
| A13 | Login rate limit 5 failures / 15 min; password minimum 8 characters | Low |
| A14 | API docs disabled or protected in production | Low |
| A15 | Shareable deep links contain only IDs | Low |

---

## 14. Decisions Requiring Approval

Work that depends on a decision MUST NOT start until it is approved. Recommended option is listed first.

| # | Decision | Options | Recommendation | Blocks | Status |
|---|---|---|---|---|---|
| **D1** | Must users log in to navigate? | (a) Navigation public; login only for admin and future personal features · (b) Login required for everything | **(a)** — first-time visitors are the primary persona | §7, all public pages | ✅ **Approved** — (a) Navigation public |
| **D2** | Session mechanism | (a) Stateless signed tokens (e.g. JWT) with expiry · (b) Server-side sessions with cookies | **(a)** — fits separate frontend/backend hosting. Token storage method to be agreed with security in mind | FR-AUTH-05 | ✅ **Approved** — (a) Stateless signed tokens (JWT in HttpOnly cookie) |
| **D3** | Single source of truth for blockages | (a) Edge has `blocked` flag; an Obstacle record is created/resolved alongside it as history · (b) No flag; an edge is blocked iff it has an active Obstacle record · (c) Keep both independent (Blueprint as-is) | **(a)** — fast lookups, simple routing, keeps history. (c) risks the two disagreeing | FR-OBS-03, §8.1, API | ✅ **Approved** — (a) Edge `blocked` flag + Obstacle history |
| **D4** | How "Prefer elevator" works | (a) Add a fixed extra cost to stair edges when enabled (keeps all costs ≥ straight-line, A\* stays correct) · (b) Reduce elevator edge cost (risks breaking A\*) · (c) Pick the elevator route only if it is within X% of the shortest | **(a)** with penalty to be tuned (e.g. +15 m per stair edge) | FR-ACC-03 | ✅ **Approved** — (a) Stair-edge penalty (+15 m, tunable) |
| **D5** | Can registered users report obstacles in MVP? | (a) No — admin only in MVP · (b) Yes, reports go to an admin review queue | **(a)** — keeps MVP small and avoids moderation | FR-OBS-09 | ✅ **Approved** — (a) Admin only in MVP |
| **D6** | Walking speed and floor-change penalty for estimated time | Suggested 1.2 m/s walking; +20 s per elevator transition, +10 s per stair flight | Approve suggested values | FR-NAV-09 | ✅ **Approved** — 1.2 m/s; +20 s elevator, +10 s stair flight |
| **D7** | Alternative routes in MVP? | (a) Post-MVP · (b) MVP, using a "penalise edges of the first route and recompute" method · (c) MVP with a k-shortest-paths algorithm | **(a)**; if needed for demo, **(b)** | FR-NAV-12 | ✅ **Approved** — (a) Post-MVP |
| **D8** | Analytics page in MVP? | (a) Post-MVP, but record route history from day one · (b) Basic page in MVP | **(a)** — Blueprint lists analytics as a goal but not in its MVP list | J7, §6.7 | ✅ **Approved** — (a) Post-MVP; record route history from day one |
| **D9** | Node ID format | (a) Numeric internal ID + unique human-readable `code` (e.g. `ENTRANCE_01`) used in UI and seed files · (b) Human-readable string as the primary key | **(a)** — Blueprint examples mix `N001` and `ENTRANCE_01`; this resolves it | §8.1, all contracts | ✅ **Approved** — (a) Numeric ID + unique `code` |
| **D10** | Sample building source | (a) Fictional building · (b) Team's real campus building (requires permission to publish plans) | **(a)** for MVP; (b) later if permitted | §8.3 | ✅ **Approved** — (a) Fictional building |
| **D11** | Backend host | Render or Railway | Either; pick based on free-tier limits for always-on WebSocket at time of deployment | §9 | ✅ **Approved** — Render |
| **D12** | How the routing graph is loaded | (a) Built from the database per request (simplest; fine at MVP size) · (b) Held in memory and refreshed on every data/blockage change | **(a)** for MVP; move to (b) only if NFR-PERF-01 is not met | FR-ADM-06, NFR-PERF-01 | ✅ **Approved** — (a) Built per request |

---

## 15. Glossary

| Term | Meaning |
|---|---|
| Node | A point in the navigation graph (junction, door, entrance, stair/elevator landing) |
| Edge | A walkable connection between two nodes, with a distance |
| Location | A named place users search for (room, lab, restroom); attached to one node |
| Blocked edge | An edge temporarily closed by an admin |
| Unavailable elevator | An elevator edge marked not operating |
| Active route | A route currently displayed on an open Navigate page with a live connection |
| Reroute | Automatic recalculation of an active route after a blockage |
| Heuristic | A\*'s estimate of remaining distance to the destination |
| Explored nodes | Nodes an algorithm examined before finding the path; used to compare efficiency |

---

## 16. Change Log

| Version | Date | Change |
|---|---|---|
| — | 2026-11-29 | All decisions in §14 approved by the project owner with the recommended options |
| 1.0 | 2026-11-29 | Initial PRD derived from NEXUS Complete Project Blueprint |
