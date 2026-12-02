# NEXUS API Contract Companion

**Owner:** Person 4 (Database & API)  
**Canonical contract:** [API.md](API.md) and the generated [openapi.json](openapi.json).  
**Scope:** implementation-facing conventions, seed scenarios, and the STOMP contract that OpenAPI cannot express.

## Contract workflow

- API.md defines REST behaviour; `openapi.json` must represent it exactly.
- Any REST contract change requires the API.md change, an updated OpenAPI export,
  regenerated frontend types, and review from Persons 1 and 2 (IC4).
- STOMP changes require matching updates here and in
  `frontend/src/lib/realtime/types.ts`, plus approval under IC5.
- This document does not introduce endpoints or fields beyond API.md.

## HTTP implementation checklist

| Concern | Required behaviour |
|---|---|
| Base path and JSON | `/api`, `application/json; charset=utf-8`; errors use `application/problem+json` |
| Fields and timestamps | camelCase; ISO-8601 UTC timestamps; optional response fields are present as `null` |
| Request safety | reject unknown fields; limit bodies to 64 KB; trim text before validation |
| Correlation | return `X-Request-Id` for every response, echoing a client UUID when supplied |
| Cache and CSRF | send `Cache-Control: no-store`; require `X-Requested-With: nexus` on every state-changing request |
| Lists | admin lists use `items`, `total`, `limit`, `offset`; default limit 50 and maximum 500 |
| Concurrent updates | admin `PUT` requests include the last-read `version`; conflicts return `409 VERSION_CONFLICT` |

## Error-code contract

| Status | Codes |
|---|---|
| 400 | `MALFORMED_REQUEST`, `INVALID_PARAMETER` |
| 401 | `UNAUTHENTICATED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN`, `CSRF_HEADER_MISSING` |
| 404 | `NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `VERSION_CONFLICT`, `HAS_DEPENDENTS`, `DUPLICATE` |
| 422 | `VALIDATION_FAILED`, `GRAPH_RULE_VIOLATION`, `INVALID_ROUTE_REQUEST` |
| 429 | `RATE_LIMITED` |
| 500 | `INTERNAL_ERROR` |
| 503 | `SERVICE_UNAVAILABLE` |

All error responses follow the RFC 9457 Problem Details shape in API.md §4:
`type`, `title`, `status`, `detail`, `code`, and `requestId`, with `errors` or
`details` where that code requires them.

## Seed scenarios

The repeatable seed is intentionally fictional and idempotent. Its scenarios
are defined by the codes below so tests and demos do not rely on database IDs.

| Scenario | Setup | Expected result |
|---|---|---|
| Longer detour (T3) | Block `JCT_G_01`–`JCT_G_02` | Main Entrance to Restroom G02 reroutes through the service corridor |
| Unreachable (T4) | Block `JCT_G_02`–`DOOR_WC_G02` | Restroom G02 has no route |
| Elevator outage (T6/T8) | Mark both elevator edges `ELEV_A_G`–`ELEV_A_F1` and `ELEV_A_F1`–`ELEV_A_F2` unavailable | Floor 2 remains reachable only via Stairs A; wheelchair routing finds no accessible route |
| One-way route (T9) | Use `JCT_G_02` → `JCT_G_03` | The security-turnstile corridor is traversable only eastbound |

## STOMP contract

The native WebSocket endpoint is `/ws`, using STOMP 1.2 with no SockJS and no
client-to-server application messages. Permit only subscriptions to
`/topic/buildings/{buildingId}/status` and `/topic/routes/{routeId}`. Every
message is JSON with `type` and `sentAt`.

| Destination | Type | Required fields |
|---|---|---|
| `/topic/buildings/{buildingId}/status` | `EDGE_STATUS_CHANGED` | `edgeId`, `blocked`, `available`, `blockedReason` |
| `/topic/buildings/{buildingId}/status` | `GRAPH_CHANGED` | none beyond the common fields |
| `/topic/routes/{routeId}` | `REROUTED` | `route` (the full N2 response with a new `routeId`), `causeEdgeId`, `causeLabel` |
| `/topic/routes/{routeId}` | `NO_ROUTE` | `reason` (`UNREACHABLE`, `NO_ACCESSIBLE_ROUTE`, or `RECALCULATION_FAILED`), `causeEdgeId`, `causeLabel` |

Connection and enforcement details (origin checks, heartbeats, limits,
reconnection, and lifecycle) remain exactly as specified in API.md §7.
