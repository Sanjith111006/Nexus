import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Layers } from "lucide-react";
import { afterEach, beforeEach, vi } from "vitest";
import { ClosuresPanel } from "@/components/admin/ClosuresPanel";
import { DataTable } from "@/components/admin/DataTable";
import { ADMIN_MESSAGES, EntityDrawer } from "@/components/admin/EntityDrawer";
import { FLOOR_DEFINITION } from "@/components/admin/entityDefinitions";
import { ToastProvider } from "@/components/feedback/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { ApiError } from "@/lib/api/errors";
import { ADMIN_CONTEXT, ADMIN_EDGES, ADMIN_NODES, list, must } from "../../support/adminFixture";
import { jsonResponse, mockFetch, problem } from "../../support/fetch";

function withProviders(ui: React.ReactElement) {
  return render(
    <TooltipProvider>
      <ToastProvider>{ui}</ToastProvider>
    </TooltipProvider>,
  );
}

describe("DataTable", () => {
  const rows = [
    { id: 1, name: "Labs", level: 1 },
    { id: 2, name: "Ground", level: 0 },
    { id: 3, name: "Offices", level: 2 },
  ];
  const columns = [
    {
      key: "name",
      header: "Name",
      cell: (row: (typeof rows)[number]) => row.name,
      sortValue: (row: (typeof rows)[number]) => row.name,
    },
    {
      key: "level",
      header: "Level",
      cell: (row: (typeof rows)[number]) => String(row.level),
      sortValue: (row: (typeof rows)[number]) => row.level,
    },
  ];

  it("sorts by header buttons and reports aria-sort", async () => {
    const user = userEvent.setup();
    render(
      <DataTable
        label="Floors"
        columns={columns}
        rows={rows}
        getRowId={(row) => row.id}
        empty={{ icon: Layers, title: "No floors yet." }}
      />,
    );
    const table = screen.getByRole("table", { name: "Floors" });
    const names = () =>
      within(table)
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.firstChild?.textContent);
    expect(names()).toEqual(["Labs", "Ground", "Offices"]);
    await user.click(within(table).getByRole("button", { name: "Level" }));
    expect(names()).toEqual(["Ground", "Labs", "Offices"]);
    expect(within(table).getAllByRole("columnheader")[1]).toHaveAttribute("aria-sort", "ascending");
    await user.click(within(table).getByRole("button", { name: "Level" }));
    expect(names()).toEqual(["Offices", "Labs", "Ground"]);
  });

  it("shows loading and empty states", () => {
    const { rerender } = render(
      <DataTable
        label="Floors"
        columns={columns}
        rows={null}
        isLoading
        getRowId={(row) => row.id}
        empty={{ icon: Layers, title: "No floors yet." }}
      />,
    );
    expect(screen.getByRole("status", { name: "Loading floors" })).toBeInTheDocument();
    rerender(
      <DataTable
        label="Floors"
        columns={columns}
        rows={[]}
        getRowId={(row) => row.id}
        empty={{ icon: Layers, title: "No floors yet." }}
      />,
    );
    expect(screen.getByRole("heading", { name: "No floors yet." })).toBeInTheDocument();
  });
});

describe("EntityDrawer (T15.6)", () => {
  function renderDrawer(submit: () => Promise<unknown>, onClose = vi.fn(), onReload = vi.fn()) {
    const floor = { ...must(ADMIN_CONTEXT.floors[0], "floor") };
    withProviders(
      <EntityDrawer
        open
        onClose={onClose}
        title="Edit floor G — Ground"
        fields={FLOOR_DEFINITION.fields(ADMIN_CONTEXT)}
        initialValues={FLOOR_DEFINITION.toValues(floor, ADMIN_CONTEXT)}
        submit={submit}
        saveLabel="Save floor"
        savedMessage="Floor saved."
        onSaved={vi.fn()}
        onReload={onReload}
      />,
    );
    return { onClose, onReload };
  }

  it("maps server field errors onto fields and keeps the input", async () => {
    const user = userEvent.setup();
    renderDrawer(() =>
      Promise.reject(
        new ApiError({
          status: 422,
          code: "GRAPH_RULE_VIOLATION",
          message: "Floors must keep their elevation order.",
          fieldErrors: [{ field: "elevationMeters", message: "Must be above the floor below." }],
        }),
      ),
    );
    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Lobby");
    await user.click(screen.getByRole("button", { name: "Save floor" }));
    expect(await screen.findByLabelText(/^Elevation/)).toHaveAccessibleDescription(
      expect.stringContaining("Must be above the floor below.") as unknown as string,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Floors must keep their elevation order.");
    expect(name).toHaveValue("Lobby");
  });

  it("shows a toast with the reason when a save fails (PRD §10.6)", async () => {
    const user = userEvent.setup();
    renderDrawer(() =>
      Promise.reject(
        new ApiError({
          status: 409,
          code: "DUPLICATE",
          message: "A floor with level 0 already exists.",
        }),
      ),
    );
    await user.click(screen.getByRole("button", { name: "Save floor" }));
    expect(await screen.findAllByText("A floor with level 0 already exists.")).toHaveLength(2);
    expect(screen.getByLabelText("Name")).toHaveValue("Ground");
  });

  it("offers to reload on VERSION_CONFLICT", async () => {
    const user = userEvent.setup();
    const { onReload } = renderDrawer(() =>
      Promise.reject(new ApiError({ status: 409, code: "VERSION_CONFLICT", message: "x" })),
    );
    await user.click(screen.getByRole("button", { name: "Save floor" }));
    expect(await screen.findByText(ADMIN_MESSAGES.versionConflict)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reload" }));
    expect(onReload).toHaveBeenCalled();
  });

  it("asks before discarding unsaved changes", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDrawer(() => Promise.resolve());
    await user.type(screen.getByLabelText("Name"), " wing");
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("heading", { name: ADMIN_MESSAGES.discardTitle })).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("closes straight away when nothing changed", async () => {
    const user = userEvent.setup();
    const { onClose } = renderDrawer(() => Promise.resolve());
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("ClosuresPanel (T17.5)", () => {
  let fetchMock: ReturnType<typeof mockFetch>;
  const blocked = must(
    ADMIN_EDGES.find((edge) => edge.id === 504),
    "edge 504",
  );

  beforeEach(() => {
    fetchMock = mockFetch();
    fetchMock.mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.startsWith("/api/admin/closures")) {
        return jsonResponse({
          body: {
            blockedEdges: [
              {
                edge: blocked,
                reason: "Cleaning",
                blockedAt: "2026-12-01T08:00:00Z",
                blockedBy: { id: 1, name: "Demo Admin" },
              },
            ],
            unavailableElevators: [],
          },
        });
      }
      if (url.startsWith("/api/admin/obstacles")) return jsonResponse({ body: list([]) });
      if (url === "/api/admin/edges/504/unblock" && init?.method === "PATCH")
        return jsonResponse({ body: { edge: { ...blocked, blocked: false } } });
      if (url === "/api/admin/edges/502/block")
        return jsonResponse({ body: { edge: blocked, affectedRouteCount: 2 } });
      return problem(404, "NOT_FOUND");
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("summarises closures and reopens one with one click", async () => {
    const onChanged = vi.fn();
    const user = userEvent.setup();
    withProviders(
      <ClosuresPanel
        buildingId={1}
        edges={ADMIN_EDGES}
        nodes={ADMIN_NODES}
        onChanged={onChanged}
      />,
    );
    expect(await screen.findByText("1 corridor closed")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Unblock Corridor C" }));
    expect(await screen.findByText("Corridor C reopened.")).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
  });

  it("blocks a corridor with a reason after confirmation", async () => {
    const user = userEvent.setup();
    const edges = ADMIN_EDGES.map((edge) =>
      edge.id === 502 ? { ...edge, label: "Corridor B" } : edge,
    );
    withProviders(
      <ClosuresPanel buildingId={1} edges={edges} nodes={ADMIN_NODES} onChanged={vi.fn()} />,
    );
    await user.click(await screen.findByRole("button", { name: "Block a corridor" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Block corridor" })).toBeDisabled();
    await user.type(within(dialog).getByRole("combobox", { name: "Corridor" }), "Corridor B");
    await user.keyboard("{ArrowDown}{Enter}");
    expect(within(dialog).getByText(/Block Corridor B\? Active routes/)).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/Reason/), "Spill");
    await user.click(within(dialog).getByRole("button", { name: "Block corridor" }));
    await waitFor(() =>
      expect(
        screen.getByText(/Corridor B closed\. 2 active routes are being recalculated\./),
      ).toBeInTheDocument(),
    );
    const call = fetchMock.mock.calls.find(([url]) => String(url) === "/api/admin/edges/502/block");
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ reason: "Spill" });
  });
});
