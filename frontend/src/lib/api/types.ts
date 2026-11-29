/**
 * CONTRACT STUB — hand-copied from API.md §6 (IC4) because `docs/openapi.json` does not exist
 * yet. AGENTS.md §15.4 allows a clearly marked stub that follows the agreed contract.
 *
 * When T2.6 lands, `src/lib/api/generated/` is produced by openapi-typescript and this file
 * must be reduced to re-exports of the generated schemas, keeping the same exported names so
 * callers do not change. Do not add fields that are not in API.md.
 */

/** API.md §6.0 User */
export type UserRole = "USER" | "ADMIN";

export interface User {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;
}

/** API.md §6.0 Building */
export interface Building {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly address: string | null;
}

/** API.md §6.0 Floor */
export interface Floor {
  readonly id: number;
  readonly buildingId: number;
  readonly level: number;
  readonly name: string;
  readonly shortLabel: string;
  readonly elevationMeters: number;
  readonly widthMeters: number;
  readonly depthMeters: number;
}

/** API.md §6.2 P1 — `{ items: Building[] }` */
export interface BuildingListResponse {
  readonly items: readonly Building[];
}

/** API.md §6.1 A1 */
export interface RegisterRequest {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

/** API.md §6.1 A2 */
export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}
