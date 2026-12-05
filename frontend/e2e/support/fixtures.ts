import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type Page,
} from "@playwright/test";

/** The backend the frontend's /api rewrite points at (playwright.config.ts). */
export const API_ORIGIN = process.env.E2E_API_ORIGIN ?? "http://localhost:8080";

/** Test admin from the backend's bootstrap (NEXUS_ADMIN_EMAIL / NEXUS_ADMIN_PASSWORD). */
export const ADMIN = {
  email: process.env.E2E_ADMIN_EMAIL ?? "",
  password: process.env.E2E_ADMIN_PASSWORD ?? "",
};
export const HAS_ADMIN = ADMIN.email.length > 0 && ADMIN.password.length > 0;

/** DESIGN.md §11.6: no serious or critical axe violations on any page. */
export async function expectNoSeriousA11yViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );
  expect(
    serious.map(
      (violation) =>
        `${violation.id}: ${violation.help} — ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`,
    ),
  ).toEqual([]);
}

interface SeedLocation {
  readonly id: number;
  readonly name: string;
  readonly floorId: number;
  readonly nodeId: number;
}
interface SeedEdge {
  readonly id: number;
  readonly type: string;
  readonly label: string | null;
  readonly available: boolean;
  readonly blocked: boolean;
}
export interface SeedMap {
  readonly building: { readonly id: number; readonly name: string };
  readonly locations: readonly SeedLocation[];
  readonly edges: readonly SeedEdge[];
  readonly floors: readonly {
    readonly id: number;
    readonly name: string;
    readonly level: number;
  }[];
  readonly nodes: readonly {
    readonly id: number;
    readonly code: string;
    readonly floorId: number;
    readonly x: number;
    readonly y: number;
  }[];
}

let cachedSeed: Promise<SeedMap> | null = null;

/**
 * The seeded demo building (DATABASE.md §10), looked up by name so tests don't hard-code IDs.
 * Fetched once per run: `/map` is rate limited (60/min/IP, API.md §9) and the pages under test
 * load it too.
 */
export function seedMap(request: APIRequestContext): Promise<SeedMap> {
  cachedSeed ??= (async () => {
    const buildings = await (await request.get(`${API_ORIGIN}/api/buildings`)).json();
    const building = buildings.items[0];
    expect(building, "the backend must run with NEXUS_SEED_SAMPLE_DATA=true").toBeTruthy();
    const response = await request.get(`${API_ORIGIN}/api/buildings/${building.id}/map`);
    expect(response.ok(), `GET /map → ${response.status()}`).toBeTruthy();
    return (await response.json()) as SeedMap;
  })();
  return cachedSeed;
}

/**
 * Undo steps for data a test changes (closures, created rows). They run in `afterEach`, which
 * also runs after a timeout — a `finally` block would not.
 */
const undoSteps: (() => Promise<unknown>)[] = [];

export function onCleanup(step: () => Promise<unknown>): void {
  undoSteps.push(step);
}

export async function runCleanup(): Promise<void> {
  for (let step = undoSteps.pop(); step; step = undoSteps.pop()) {
    await step().catch(() => undefined);
  }
}

export function locationNamed(map: SeedMap, name: string): SeedLocation {
  const location = map.locations.find((candidate) => candidate.name === name);
  if (!location) throw new Error(`Seed location "${name}" not found`);
  return location;
}

/**
 * Admin calls straight to the backend for test setup and clean-up (closures, data), sharing one
 * logged-in session for the whole run.
 */
let adminContext: Promise<APIRequestContext> | null = null;

/** One admin session per run: login is rate limited (20 attempts/IP/15 min, API.md §9). */
function adminSession(): Promise<APIRequestContext> {
  adminContext ??= (async () => {
    const context = await playwrightRequest.newContext();
    const login = await context.post(`${API_ORIGIN}/api/auth/login`, {
      data: ADMIN,
      headers: { "X-Requested-With": "nexus" },
    });
    expect(login.ok(), `admin login for test setup → ${login.status()}`).toBeTruthy();
    return context;
  })();
  return adminContext;
}

export async function adminApi() {
  const request = await adminSession();
  const headers = { "X-Requested-With": "nexus" };
  async function call(method: "post" | "patch" | "delete", path: string, data?: unknown) {
    const response = await request[method](`${API_ORIGIN}/api${path}`, {
      headers,
      ...(data === undefined ? {} : { data }),
    });
    expect(response.ok(), `${method.toUpperCase()} ${path} → ${response.status()}`).toBeTruthy();
    return response.status() === 204 ? null : response.json();
  }
  return {
    block: (edgeId: number, reason: string) =>
      call("patch", `/admin/edges/${edgeId}/block`, { reason }),
    unblock: (edgeId: number) => call("patch", `/admin/edges/${edgeId}/unblock`),
    setAvailable: (edgeId: number, available: boolean) =>
      call("patch", `/admin/edges/${edgeId}/availability`, { available }),
    create: (resource: string, data: unknown) => call("post", `/admin/${resource}`, data),
    remove: (resource: string, id: number) => call("delete", `/admin/${resource}/${id}`),
  };
}

/** Picks a place in a From/To combobox by typing part of its name. */
export async function choosePlace(page: Page, field: "From" | "To", query: string, name: RegExp) {
  const input = page.getByRole("combobox", { name: field, exact: true });
  await input.click();
  await input.fill(query);
  await page.getByRole("option", { name }).first().click();
  await expect(input).toHaveValue(name);
}
