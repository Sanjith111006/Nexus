"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Building2, ChevronRight, DoorOpen, Layers, Network } from "lucide-react";
import { Tabs } from "radix-ui";
import { ClosuresPanel } from "@/components/admin/ClosuresPanel";
import {
  BUILDING_DEFINITION,
  EDGE_DEFINITION,
  EDGE_TYPE_OPTIONS,
  FLOOR_DEFINITION,
  LOCATION_DEFINITION,
  NODE_DEFINITION,
  NODE_TYPE_LABEL,
  edgeDisplayName,
  type AdminContext,
} from "@/components/admin/entityDefinitions";
import { EntityTab } from "@/components/admin/EntityTab";
import { Banner } from "@/components/feedback/Banner";
import { EmptyState } from "@/components/feedback/EmptyState";
import { SkeletonList } from "@/components/feedback/Skeleton";
import { StatusChip } from "@/components/feedback/StatusChip";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { FloorPlanMap } from "@/components/map2d/FloorPlanMap";
import { LOCATION_TYPE_LABEL } from "@/components/navigation/LocationTypeIcon";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useApiResource } from "@/hooks/useApiResource";
import { MEDIA, useMediaQuery } from "@/hooks/useMediaQuery";
import { listAdmin } from "@/lib/api/admin";
import type { AdminEdge, AdminFloor, AdminLocation, AdminNode } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { formatDateTime, formatDistance } from "@/lib/format";
import { parseId } from "@/state/navigateParams";

export const ADMIN_TABS = [
  { id: "closures", label: "Closures" },
  { id: "buildings", label: "Buildings" },
  { id: "floors", label: "Floors" },
  { id: "locations", label: "Locations" },
  { id: "graph", label: "Graph" },
] as const;

export type AdminTabId = (typeof ADMIN_TABS)[number]["id"];

/** DESIGN.md §12.6: Closures is the default — the most time-sensitive task. */
export const DEFAULT_ADMIN_TAB: AdminTabId = "closures";

function parseTab(value: string | null): AdminTabId {
  return ADMIN_TABS.find((tab) => tab.id === value)?.id ?? DEFAULT_ADMIN_TAB;
}

/**
 * `/admin?tab=floors&building=1` (IMPLEMENTATION_PLAN T15.1). Tabs and the building live in the
 * URL so Back works and links can be shared (DESIGN.md §7.1). Shown only after `AdminGate`
 * confirms the ADMIN role; the backend enforces it on every call.
 */
export function AdminView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isWide = useMediaQuery(MEDIA.lg);
  const tab = parseTab(searchParams.get("tab"));
  const requestedBuilding = parseId(searchParams.get("building"));
  const [revision, setRevision] = useState(0);
  const refresh = () => setRevision((value) => value + 1);

  const buildings = useApiResource(`admin-buildings:${revision}`, (signal) =>
    listAdmin("buildings", { sort: "name" }, signal),
  );
  const buildingRows = buildings.data?.items ?? null;
  const building =
    buildingRows?.find((candidate) => candidate.id === requestedBuilding) ??
    buildingRows?.[0] ??
    null;
  const buildingId = building?.id ?? null;

  const key = (resource: string) =>
    buildingId === null ? null : `admin-${resource}:${buildingId}:${revision}`;
  const floors = useApiResource(key("floors"), (signal) =>
    listAdmin("floors", { buildingId, sort: "level" }, signal),
  );
  const nodes = useApiResource(key("nodes"), (signal) =>
    listAdmin("nodes", { buildingId }, signal),
  );
  const edges = useApiResource(key("edges"), (signal) =>
    listAdmin("edges", { buildingId }, signal),
  );
  const locations = useApiResource(key("locations"), (signal) =>
    listAdmin("locations", { buildingId }, signal),
  );

  const context: AdminContext | null = useMemo(
    () =>
      buildingId === null
        ? null
        : { buildingId, floors: floors.data?.items ?? [], nodes: nodes.data?.items ?? [] },
    [buildingId, floors.data, nodes.data],
  );

  function navigate(patch: { tab?: AdminTabId; building?: number | null }) {
    const query = new URLSearchParams();
    const nextTab = patch.tab ?? tab;
    const nextBuilding = patch.building === undefined ? buildingId : patch.building;
    if (nextTab !== DEFAULT_ADMIN_TAB) query.set("tab", nextTab);
    if (nextBuilding !== null) query.set("building", String(nextBuilding));
    const search = query.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }

  const tabLabel = ADMIN_TABS.find((candidate) => candidate.id === tab)?.label ?? "";
  const floorsById = new Map((floors.data?.items ?? []).map((floor) => [floor.id, floor]));
  const nodeCode = (id: number) =>
    nodes.data?.items.find((node) => node.id === id)?.code ?? `#${id}`;
  const needsBuilding = tab !== "buildings";
  const noFloors = floors.status === "success" && (floors.data?.items.length ?? 0) === 0;

  function floorCell(floorId: number) {
    const floor = floorsById.get(floorId);
    return floor ? (
      <span className="inline-flex items-center gap-2">
        <FloorBadge label={floor.shortLabel} size="sm" />
        <span className="text-fg-secondary">{floor.name}</span>
      </span>
    ) : (
      "—"
    );
  }

  let panel = null;
  if (tab === "buildings") {
    panel = (
      <EntityTab
        definition={BUILDING_DEFINITION}
        context={context ?? { buildingId: 0, floors: [], nodes: [] }}
        title="Buildings"
        rows={buildingRows}
        isLoading={buildings.status === "loading"}
        error={buildings.error}
        onRetry={buildings.retry}
        onChanged={refresh}
        searchText={(row) => `${row.name} ${row.address ?? ""}`}
        empty={{
          icon: Building2,
          title: "No buildings yet.",
          description: "Add the first building.",
        }}
        deleteConsequence={() => "Its route history is deleted too. This can't be undone."}
        columns={[
          { key: "name", header: "Name", cell: (row) => row.name, sortValue: (row) => row.name },
          { key: "address", header: "Address", cell: (row) => row.address ?? "—" },
          {
            key: "updated",
            header: "Updated",
            cell: (row) => formatDateTime(row.updatedAt),
            sortValue: (row) => row.updatedAt,
          },
        ]}
      />
    );
  } else if (context === null) {
    panel = null;
  } else if (tab === "floors") {
    panel = (
      <EntityTab
        definition={FLOOR_DEFINITION}
        context={context}
        title="Floors"
        rows={floors.data?.items ?? null}
        isLoading={floors.status === "loading"}
        error={floors.error}
        onRetry={floors.retry}
        onChanged={refresh}
        searchText={(row) => `${row.shortLabel} ${row.name}`}
        empty={{ icon: Layers, title: "No floors yet.", description: "Add the first floor." }}
        columns={[
          {
            key: "level",
            header: "Level",
            cell: (row) => <FloorBadge label={row.shortLabel} size="sm" />,
            sortValue: (row) => row.level,
          },
          { key: "name", header: "Name", cell: (row) => row.name, sortValue: (row) => row.name },
          {
            key: "elevation",
            header: "Elevation",
            mono: true,
            cell: (row) => `${row.elevationMeters} m`,
          },
          {
            key: "size",
            header: "Size",
            mono: true,
            cell: (row) => `${row.widthMeters} × ${row.depthMeters} m`,
          },
        ]}
      />
    );
  } else if (tab === "locations") {
    panel = (
      <LocationsTab
        context={context}
        rows={locations}
        floorCell={floorCell}
        nodeCode={nodeCode}
        noFloors={noFloors}
        onChanged={refresh}
      />
    );
  } else if (tab === "graph") {
    panel = (
      <GraphTab
        context={context}
        buildingName={building?.name ?? ""}
        nodes={nodes}
        edges={edges}
        locations={locations.data?.items ?? []}
        floorCell={floorCell}
        nodeCode={nodeCode}
        noFloors={noFloors}
        onChanged={refresh}
        showPreview={isWide}
      />
    );
  } else {
    panel = (
      <ClosuresPanel
        buildingId={context.buildingId}
        edges={edges.data?.items ?? []}
        nodes={nodes.data?.items ?? []}
        onChanged={refresh}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1 text-small text-fg-secondary">
          <li>
            <Link href="/admin" className="underline-offset-2 hover:underline">
              Admin
            </Link>
          </li>
          {building && needsBuilding ? (
            <li className="inline-flex items-center gap-1">
              <ChevronRight aria-hidden="true" className="size-icon-sm" />
              {building.name}
            </li>
          ) : null}
          <li className="inline-flex items-center gap-1" aria-current="page">
            <ChevronRight aria-hidden="true" className="size-icon-sm" />
            <span className="text-fg-primary">{tabLabel}</span>
          </li>
        </ol>
      </nav>

      <div className="flex flex-wrap items-end gap-4">
        <h1 className="text-h1-mobile text-fg-primary md:text-h1">Admin</h1>
        {buildingRows && buildingRows.length > 0 ? (
          <label className="ml-auto flex flex-col gap-1">
            <span className="text-small font-medium text-fg-primary">Building</span>
            <select
              value={buildingId ?? ""}
              onChange={(event) => navigate({ building: Number(event.target.value) })}
              className="h-control min-w-menu rounded-md border border-line-strong bg-surface-card px-3 text-body text-fg-primary"
            >
              {buildingRows.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>

      <Tabs.Root
        value={tab}
        onValueChange={(value) => navigate({ tab: parseTab(value) })}
        className="flex flex-col gap-6"
      >
        {/* bp.lg and up: tabs; below: a select (DESIGN.md §10.4). */}
        {isWide ? (
          <Tabs.List aria-label="Admin sections" className="flex gap-6 border-b border-line-subtle">
            {ADMIN_TABS.map((item) => (
              <Tabs.Trigger
                key={item.id}
                value={item.id}
                className={cn(
                  "-mb-px inline-flex h-control-lg items-center border-b-2 text-small font-medium transition-colors motion-instant",
                  "border-transparent text-fg-secondary hover:text-fg-primary",
                  "data-[state=active]:border-accent data-[state=active]:text-fg-primary",
                )}
              >
                {item.label}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
        ) : (
          <label className="flex flex-col gap-1">
            <span className="text-small font-medium text-fg-primary">Section</span>
            <select
              value={tab}
              onChange={(event) => navigate({ tab: parseTab(event.target.value) })}
              className="h-control rounded-md border border-line-strong bg-surface-card px-3 text-body text-fg-primary"
            >
              {ADMIN_TABS.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        )}

        <Tabs.Content value={tab} className="outline-none" forceMount>
          {buildings.status === "error" && !buildingRows ? (
            <Banner
              tone="danger"
              live="alert"
              action={
                <Button size="sm" variant="secondary" onClick={buildings.retry}>
                  Retry
                </Button>
              }
            >
              {buildings.error?.isServerUnreachable
                ? buildings.error.message
                : "Couldn't load buildings."}
            </Banner>
          ) : needsBuilding && buildingRows && buildingRows.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Add a building first."
              description="Floors, places, the graph and closures all belong to a building."
              action={
                <Button variant="primary" onClick={() => navigate({ tab: "buildings" })}>
                  Go to Buildings
                </Button>
              }
            />
          ) : !buildingRows ? (
            <SkeletonList label="Loading admin data" rows={5} />
          ) : (
            panel
          )}
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}

/* ----------------------------------------- Locations tab ----------------------------------------- */

type ListResource<T> = ReturnType<typeof useApiResource<{ readonly items: readonly T[] }>>;

function FloorFilter({
  floors,
  value,
  onChange,
}: {
  readonly floors: readonly AdminFloor[];
  readonly value: number | null;
  readonly onChange: (floorId: number | null) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-small font-medium text-fg-primary">Floor</span>
      <select
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
        className="h-control rounded-md border border-line-strong bg-surface-card px-3 text-body text-fg-primary"
      >
        <option value="">All floors</option>
        {[...floors]
          .sort((a, b) => b.level - a.level)
          .map((floor) => (
            <option key={floor.id} value={floor.id}>
              {floor.shortLabel} — {floor.name}
            </option>
          ))}
      </select>
    </label>
  );
}

function LocationsTab({
  context,
  rows,
  floorCell,
  nodeCode,
  noFloors,
  onChanged,
}: {
  readonly context: AdminContext;
  readonly rows: ListResource<AdminLocation>;
  readonly floorCell: (floorId: number) => ReactNode;
  readonly nodeCode: (id: number) => string;
  readonly noFloors: boolean;
  readonly onChanged: () => void;
}) {
  const [floorId, setFloorId] = useState<number | null>(null);
  return (
    <EntityTab
      definition={LOCATION_DEFINITION}
      context={context}
      title="Locations"
      rows={rows.data?.items ?? null}
      isLoading={rows.status === "loading"}
      error={rows.error}
      onRetry={rows.retry}
      onChanged={onChanged}
      searchText={(row) => `${row.name} ${row.roomCode ?? ""}`}
      filters={<FloorFilter floors={context.floors} value={floorId} onChange={setFloorId} />}
      filterRow={(row) => floorId === null || row.floorId === floorId}
      addDisabledReason={noFloors ? "Add a floor first." : null}
      empty={{
        icon: DoorOpen,
        title: "No locations yet.",
        description: "Add rooms and facilities people can search for.",
      }}
      columns={[
        { key: "name", header: "Name", cell: (row) => row.name, sortValue: (row) => row.name },
        {
          key: "code",
          header: "Room code",
          mono: true,
          cell: (row) => row.roomCode ?? "—",
          sortValue: (row) => row.roomCode ?? "",
        },
        { key: "type", header: "Type", cell: (row) => LOCATION_TYPE_LABEL[row.type] },
        { key: "floor", header: "Floor", cell: (row) => floorCell(row.floorId) },
        { key: "node", header: "Node", mono: true, cell: (row) => nodeCode(row.nodeId) },
      ]}
    />
  );
}

/* -------------------------------------------- Graph tab ------------------------------------------ */

function edgeStatus(edge: AdminEdge) {
  if (edge.blocked) return <StatusChip status="blocked" />;
  if (!edge.available) return <StatusChip status="unavailable" />;
  return <StatusChip status="open" />;
}

function GraphTab({
  context,
  buildingName,
  nodes,
  edges,
  locations,
  floorCell,
  nodeCode,
  noFloors,
  onChanged,
  showPreview,
}: {
  readonly context: AdminContext;
  readonly buildingName: string;
  readonly nodes: ListResource<AdminNode>;
  readonly edges: ListResource<AdminEdge>;
  readonly locations: readonly AdminLocation[];
  readonly floorCell: (floorId: number) => ReactNode;
  readonly nodeCode: (id: number) => string;
  readonly noFloors: boolean;
  readonly onChanged: () => void;
  readonly showPreview: boolean;
}) {
  const [view, setView] = useState<"nodes" | "edges">("nodes");
  const [floorId, setFloorId] = useState<number | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<number | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<number | null>(null);
  const nodeRows = nodes.data?.items ?? [];
  const edgeRows = edges.data?.items ?? [];
  const nodeFloor = (id: number) => nodeRows.find((node) => node.id === id)?.floorId ?? null;
  const edgeTouchesFloor = (edge: AdminEdge, floor: number) =>
    nodeFloor(edge.sourceNodeId) === floor || nodeFloor(edge.targetNodeId) === floor;

  // Preview floor: the selection's floor, else the filter, else the lowest floor.
  const selectedNode = nodeRows.find((node) => node.id === selectedNodeId);
  const selectedEdge = edgeRows.find((edge) => edge.id === selectedEdgeId);
  const lowest = [...context.floors].sort((a, b) => a.level - b.level)[0]?.id ?? null;
  const previewFloorId =
    (view === "nodes"
      ? selectedNode?.floorId
      : selectedEdge
        ? nodeFloor(selectedEdge.sourceNodeId)
        : null) ??
    floorId ??
    lowest;

  const table =
    view === "nodes" ? (
      <EntityTab
        definition={NODE_DEFINITION}
        context={context}
        title="Nodes"
        rows={nodes.data?.items ?? null}
        isLoading={nodes.status === "loading"}
        error={nodes.error}
        onRetry={nodes.retry}
        onChanged={onChanged}
        searchText={(row) => `${row.code} ${row.name ?? ""}`}
        filters={<FloorFilter floors={context.floors} value={floorId} onChange={setFloorId} />}
        filterRow={(row) => floorId === null || row.floorId === floorId}
        addDisabledReason={noFloors ? "Add a floor first." : null}
        allowDeleteWithEdges
        selectedId={selectedNodeId}
        onSelect={(row) => setSelectedNodeId(row.id)}
        empty={{
          icon: Network,
          title: "No nodes yet.",
          description: "Nodes are the points routes pass through.",
        }}
        columns={[
          {
            key: "code",
            header: "Code",
            mono: true,
            cell: (row) => row.code,
            sortValue: (row) => row.code,
          },
          { key: "name", header: "Name", cell: (row) => row.name ?? "—" },
          {
            key: "type",
            header: "Type",
            cell: (row) => NODE_TYPE_LABEL[row.type],
            sortValue: (row) => row.type,
          },
          { key: "floor", header: "Floor", cell: (row) => floorCell(row.floorId) },
          { key: "xy", header: "X, Y", mono: true, cell: (row) => `${row.x}, ${row.y}` },
          {
            key: "selectable",
            header: "Selectable",
            cell: (row) => (row.selectable ? "Yes" : "No"),
          },
        ]}
      />
    ) : (
      <EntityTab
        definition={EDGE_DEFINITION}
        context={context}
        title="Edges"
        rows={edges.data?.items ?? null}
        isLoading={edges.status === "loading"}
        error={edges.error}
        onRetry={edges.retry}
        onChanged={onChanged}
        searchText={(row) =>
          `${edgeDisplayName(row, nodeRows)} ${nodeCode(row.sourceNodeId)} ${nodeCode(row.targetNodeId)}`
        }
        filters={<FloorFilter floors={context.floors} value={floorId} onChange={setFloorId} />}
        filterRow={(row) => floorId === null || edgeTouchesFloor(row, floorId)}
        addDisabledReason={nodeRows.length < 2 ? "Add at least two nodes first." : null}
        selectedId={selectedEdgeId}
        onSelect={(row) => setSelectedEdgeId(row.id)}
        deleteConsequence={() =>
          "Active routes that use it will be recalculated. This can't be undone."
        }
        empty={{
          icon: Network,
          title: "No edges yet.",
          description: "Edges connect nodes so routes can pass between them.",
        }}
        columns={[
          {
            key: "name",
            header: "Edge",
            cell: (row) => edgeDisplayName(row, nodeRows),
            sortValue: (row) => edgeDisplayName(row, nodeRows),
          },
          {
            key: "type",
            header: "Type",
            cell: (row) =>
              EDGE_TYPE_OPTIONS.find((option) => option.value === row.type)?.label ?? row.type,
            sortValue: (row) => row.type,
          },
          {
            key: "distance",
            header: "Distance",
            mono: true,
            cell: (row) => formatDistance(row.distanceMeters),
            sortValue: (row) => row.distanceMeters,
          },
          {
            key: "direction",
            header: "Direction",
            cell: (row) => (row.bidirectional ? "Two-way" : "One-way →"),
          },
          {
            key: "accessible",
            header: "Accessible",
            cell: (row) => (row.accessible ? "Yes" : "No"),
          },
          { key: "status", header: "Status", cell: edgeStatus },
        ]}
      />
    );

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        label="Graph data"
        options={[
          { value: "nodes", label: "Nodes" },
          { value: "edges", label: "Edges" },
        ]}
        value={view}
        onValueChange={setView}
        className="self-start"
      />
      <div className={cn("grid gap-6", showPreview && "grid-cols-[minmax(0,3fr)_minmax(0,2fr)]")}>
        <div className="min-w-0">{table}</div>
        {/* DESIGN.md §12.6: a read-only preview of the floor, highlighting the selection. */}
        {showPreview && previewFloorId !== null ? (
          <section
            aria-label="Map preview"
            className="sticky top-4 h-panel-md min-h-0 overflow-hidden rounded-lg border border-line-subtle self-start lg:h-[calc(100dvh-var(--spacing-topbar)-var(--spacing-16))]"
          >
            <FloorPlanMap
              building={{ id: context.buildingId, name: buildingName }}
              floors={context.floors}
              nodes={nodeRows}
              edges={edgeRows}
              locations={locations}
              selectedFloorId={previewFloorId}
              layers={{ graph: true }}
              selectedNodeId={view === "nodes" ? selectedNodeId : null}
              selectedEdgeId={view === "edges" ? selectedEdgeId : null}
              className="size-full"
            />
          </section>
        ) : null}
      </div>
    </div>
  );
}
