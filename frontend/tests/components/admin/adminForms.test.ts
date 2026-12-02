import { afterEach, beforeEach, vi } from "vitest";
import { describeDependents } from "@/components/admin/DeleteDialog";
import { closureSummary } from "@/components/admin/ClosuresPanel";
import {
  EDGE_DEFINITION,
  FLOOR_DEFINITION,
  LOCATION_DEFINITION,
  NODE_DEFINITION,
  STAIRS_NOT_ACCESSIBLE,
  edgeDisplayName,
  straightLineMinimum,
} from "@/components/admin/entityDefinitions";
import { validateField, validateForm, type FieldConfig } from "@/components/admin/entityForm";
import { blockEdge, updateAdmin } from "@/lib/api/admin";
import { ADMIN_CONTEXT, ADMIN_EDGES, ADMIN_NODES, must } from "../../support/adminFixture";
import { jsonResponse, mockFetch, requestHeaders } from "../../support/fetch";

function field(fields: readonly FieldConfig[], name: string): FieldConfig {
  const found = fields.find((candidate) => candidate.name === name);
  if (!found) throw new Error(`missing field ${name}`);
  return found;
}

describe("generic field validation", () => {
  it("checks required, length, numbers and patterns", () => {
    const fields = FLOOR_DEFINITION.fields(ADMIN_CONTEXT);
    const errors = validateForm(fields, {
      level: "1.5",
      shortLabel: "toolong",
      name: "",
      elevationMeters: "",
      widthMeters: "12.345",
      depthMeters: "-1",
    });
    expect(errors).toEqual({
      level: "Enter a whole number.",
      shortLabel: "Use 3 characters or fewer.",
      name: "Enter name.",
      widthMeters: "Use at most 2 decimal places.",
      depthMeters: "Must be at least 0.01.",
    });
  });
});

describe("entity definitions", () => {
  it("builds floor requests, leaving elevation to the server default when blank", () => {
    const values = FLOOR_DEFINITION.toValues(null, ADMIN_CONTEXT);
    expect(
      FLOOR_DEFINITION.toInput(
        {
          ...values,
          level: "2",
          shortLabel: "2",
          name: "Offices",
          widthMeters: "40",
          depthMeters: "24",
        },
        ADMIN_CONTEXT,
      ),
    ).toEqual({
      buildingId: 1,
      level: 2,
      name: "Offices",
      shortLabel: "2",
      elevationMeters: null,
      widthMeters: 40,
      depthMeters: 24,
    });
  });

  it("computes the straight-line minimum in 3D, rounded up", () => {
    // Nodes 101 (2, 12, G) and 103 (20, 12, G): 18 m apart.
    expect(straightLineMinimum(101, 103, ADMIN_CONTEXT)).toBe(18);
    // Elevator 104 (G, elevation 0) to 204 (floor 1, elevation 4): 4 m vertical.
    expect(straightLineMinimum(104, 204, ADMIN_CONTEXT)).toBe(4);
  });

  it("rejects an edge shorter than the straight line and hints the minimum", () => {
    const fields = EDGE_DEFINITION.fields(ADMIN_CONTEXT);
    const values = {
      ...EDGE_DEFINITION.toValues(null, ADMIN_CONTEXT),
      sourceNodeId: "101",
      targetNodeId: "103",
      distanceMeters: "10",
    };
    const distance = field(fields, "distanceMeters");
    expect(validateField(distance, values)).toBe(
      "Must be at least 18.00 m (straight-line distance).",
    );
    expect(typeof distance.hint === "function" && distance.hint(values)).toBe("Minimum 18.00 m");
  });

  it("forces stairs to be inaccessible (DESIGN.md §7.2)", () => {
    const values = EDGE_DEFINITION.toValues(null, ADMIN_CONTEXT);
    const derived = EDGE_DEFINITION.deriveValues?.("type", { ...values, type: "STAIRS" }) ?? values;
    expect(derived.accessible).toBe(false);
    const accessible = field(EDGE_DEFINITION.fields(ADMIN_CONTEXT), "accessible");
    expect(accessible.disabledReason?.(derived)).toBe(STAIRS_NOT_ACCESSIBLE);
    const input = EDGE_DEFINITION.toInput(
      {
        ...derived,
        accessible: true,
        sourceNodeId: "105",
        targetNodeId: "204",
        distanceMeters: "9",
        direction: "ONE_WAY",
      },
      ADMIN_CONTEXT,
    );
    expect(input).toMatchObject({ type: "STAIRS", accessible: false, bidirectional: false });
  });

  it("names edges by label, else by node codes", () => {
    expect(edgeDisplayName(must(ADMIN_EDGES.find((edge) => edge.id === 504)), ADMIN_NODES)).toBe(
      "Corridor C",
    );
    expect(
      edgeDisplayName({ label: null, sourceNodeId: 101, targetNodeId: 102 }, ADMIN_NODES),
    ).toBe("N101 → N102");
  });

  it("makes entrances selectable and clears a location's node when its floor changes", () => {
    const node = NODE_DEFINITION.toValues(null, ADMIN_CONTEXT);
    expect(NODE_DEFINITION.deriveValues?.("type", { ...node, type: "ENTRANCE" }).selectable).toBe(
      true,
    );
    const location = {
      ...LOCATION_DEFINITION.toValues(null, ADMIN_CONTEXT),
      floorId: "1",
      nodeId: "102",
    };
    expect(
      LOCATION_DEFINITION.deriveValues?.("floorId", { ...location, floorId: "2" }).nodeId,
    ).toBe("");
  });

  it("checks node coordinates against the floor size", () => {
    const x = field(NODE_DEFINITION.fields(ADMIN_CONTEXT), "x");
    expect(validateField(x, { floorId: "1", x: "41" })).toBe(
      "Must be inside the floor (at most 40 m).",
    );
    expect(validateField(x, { floorId: "1", x: "39" })).toBeNull();
  });
});

describe("admin helpers", () => {
  it("describes dependents and closures in plain words", () => {
    expect(describeDependents({ nodes: 4, locations: 1 })).toBe("4 nodes and 1 location");
    expect(describeDependents({ floors: 0 })).toBeNull();
    expect(closureSummary(0, 0)).toBe("All corridors are open.");
    expect(closureSummary(2, 1)).toBe("2 corridors closed · 1 elevator unavailable");
  });
});

describe("admin API client", () => {
  let fetchMock: ReturnType<typeof mockFetch>;
  beforeEach(() => {
    fetchMock = mockFetch();
    fetchMock.mockImplementation(async () => jsonResponse({ body: {} }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends version on PUT and drops buildingId for floors (API.md F3)", async () => {
    await updateAdmin(
      "floors",
      7,
      {
        buildingId: 1,
        level: 1,
        name: "Labs",
        shortLabel: "1",
        elevationMeters: null,
        widthMeters: 40,
        depthMeters: 24,
      },
      3,
    );
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/admin/floors/7");
    expect(init?.method).toBe("PUT");
    expect(JSON.parse(String(init?.body))).toEqual({
      level: 1,
      name: "Labs",
      shortLabel: "1",
      elevationMeters: null,
      widthMeters: 40,
      depthMeters: 24,
      version: 3,
    });
  });

  it("blocks with an optional reason and the CSRF header", async () => {
    await blockEdge(504, null);
    const call = fetchMock.mock.calls[0];
    expect(call?.[0]).toBe("/api/admin/edges/504/block");
    expect(call?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({});
    expect(call && requestHeaders(call)["X-Requested-With"]).toBe("nexus");
  });
});
