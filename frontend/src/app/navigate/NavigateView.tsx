"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Building2, Pencil, X } from "lucide-react";
import { ALGORITHM_LABEL } from "@/components/algorithms/algorithmMeta";
import { Banner } from "@/components/feedback/Banner";
import { EmptyState } from "@/components/feedback/EmptyState";
import { PageErrorState } from "@/components/feedback/PageErrorState";
import { useToast } from "@/components/feedback/Toast";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { FloorSelector } from "@/components/floor/FloorSelector";
import { AppShell } from "@/components/layout/AppShell";
import { PageShell } from "@/components/layout/PageShell";
import { FloorPlanMap } from "@/components/map2d/FloorPlanMap";
import { BuildingScene3D } from "@/components/map3d/BuildingScene3D";
import { EndpointsBlock, type EndpointRole } from "@/components/navigation/EndpointsBlock";
import { stepNodeIds } from "@/components/navigation/InstructionList";
import { MapStage, MapViewToggle } from "@/components/navigation/MapStage";
import { PreferenceToggles } from "@/components/navigation/PreferenceToggles";
import { ROUTE_MESSAGES, RoutePanel, reroutedMessage } from "@/components/navigation/RoutePanel";
import { Button } from "@/components/ui/Button";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useActiveBuilding } from "@/hooks/useActiveBuilding";
import { useLiveBuildingMap } from "@/hooks/useLiveBuildingMap";
import { MEDIA, useMediaQuery } from "@/hooks/useMediaQuery";
import { useRoute } from "@/hooks/useRoute";
import { useOnRealtimeReconnect, useRealtimeStatus, useRouteUpdates } from "@/hooks/useRealtime";
import type { RouteUpdateMessage } from "@/lib/realtime/types";
import type { AlgorithmId, BuildingMap, Preferences, RouteResponse } from "@/lib/api/types";
import { formatDistance, formatDuration, formatRouteAnnouncement } from "@/lib/format";
import { mapInsetsForLayout } from "@/lib/map/layoutInsets";
import { isWebGLAvailable } from "@/lib/map/webgl";
import { defaultFloorId, resolveEndpoint, sortedFloors } from "@/state/endpoints";
import { useNavigateSession } from "@/state/NavigateSessionContext";
import { effectivePreferences } from "@/state/preferences";

const ALGORITHM_OPTIONS = [
  { value: "ASTAR", label: "A*" },
  { value: "DIJKSTRA", label: "Dijkstra" },
] as const satisfies readonly { value: AlgorithmId; label: string }[];

const PICK_PROMPT: Record<EndpointRole, string> = {
  from: "Click a place on the map to set your start.",
  to: "Click a place on the map to set your destination.",
};

const noSubscription = () => () => undefined;

/** DESIGN.md §9.6 step 5: the old route fades out 2 s after a reroute. */
export const REROUTE_GHOST_MS = 2_000;

/** Stays in sync with the inputs a route was calculated from (DESIGN.md DD4). */
function routeInputKey(parts: {
  buildingId: number | null;
  sourceNodeId: number | null;
  destinationNodeId: number | null;
  destinationLocationId: number | null;
  preferences: Preferences;
  algorithm: AlgorithmId;
}): string {
  return JSON.stringify(parts);
}

/**
 * `/navigate` — journeys J1 and J2 (PRD §6.2, DESIGN.md §12.2, IMPLEMENTATION_PLAN Phase 12).
 * Reads and writes its state through the URL session; the server calculates every route.
 */
export function NavigateView() {
  const session = useNavigateSession();
  const active = useActiveBuilding(session.buildingId);
  const map = useLiveBuildingMap(active.buildingId);

  if (active.noBuildings) {
    return (
      <PageShell width="landing">
        <EmptyState
          icon={Building2}
          headingLevel={1}
          title="No buildings are available yet."
          action={
            <Button asChild variant="secondary">
              <Link href="/">Go to home</Link>
            </Button>
          }
        />
      </PageShell>
    );
  }
  if (active.status === "error" || map.error?.code === "NOT_FOUND") {
    return (
      <PageShell width="landing">
        {map.error?.code === "NOT_FOUND" ? (
          <EmptyState
            icon={Building2}
            headingLevel={1}
            title="We couldn't find that building."
            action={
              <Button asChild variant="secondary">
                <Link href="/">Choose a building</Link>
              </Button>
            }
          />
        ) : (
          <PageErrorState
            title="Couldn't load the buildings."
            onRetry={active.retry}
            referenceCode={active.error?.requestId ?? null}
          />
        )}
      </PageShell>
    );
  }
  return <NavigateWorkspace mapData={map.data} mapStatus={map.status} onRetryMap={map.retry} />;
}

interface WorkspaceProps {
  readonly mapData: BuildingMap | null;
  readonly mapStatus: "idle" | "loading" | "success" | "error";
  readonly onRetryMap: () => void;
}

function NavigateWorkspace({ mapData, mapStatus, onRetryMap }: WorkspaceProps) {
  const session = useNavigateSession();
  const route = useRoute();
  const { showToast } = useToast();
  const isDesktop = useMediaQuery(MEDIA.md);
  const isWide = useMediaQuery(MEDIA.xl);
  const webglAvailable = useSyncExternalStore(noSubscription, isWebGLAvailable, () => false);

  const [pickingRole, setPickingRole] = useState<EndpointRole | null>(null);
  const [selectedStep, setSelectedStep] = useState<number | null>(null);
  const [rightOpen, setRightOpen] = useState(false);
  const [mobileCardOpen, setMobileCardOpen] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [pulseEdgeIds, setPulseEdgeIds] = useState<readonly number[]>([]);
  // DESIGN.md §9.6: after a reroute the old route stays as a ghost for 2 s.
  const [ghostRoute, setGhostRoute] = useState<RouteResponse | null>(null);
  const liveStatus = useRealtimeStatus();

  const floors = useMemo(() => sortedFloors(mapData?.floors ?? []), [mapData]);
  const locations = mapData?.locations ?? [];
  const from = mapData ? resolveEndpoint(session.from, mapData) : null;
  const to = mapData ? resolveEndpoint(session.to, mapData) : null;
  const floorId = defaultFloorId(floors, session.floorId, from);
  const preferences = effectivePreferences(session.preferences);
  const mapReady = mapData !== null;
  const buildingId = mapData?.building.id ?? null;

  const inputKey = routeInputKey({
    buildingId,
    sourceNodeId: from?.nodeId ?? null,
    destinationNodeId: to?.nodeId ?? null,
    destinationLocationId: to?.locationId ?? null,
    preferences,
    algorithm: session.algorithm,
  });
  const routeState = route.state;
  const outOfDate =
    routeState.status === "success" &&
    routeState.response.status === "FOUND" &&
    routeState.meta.inputKey !== inputKey;
  const isCalculating = routeState.status === "loading";
  const drawn = route.drawnRoute;
  const liveUpdate = routeState.status === "success" ? (routeState.liveUpdate ?? null) : null;
  const blockedRoute = liveUpdate?.kind === "NO_ROUTE" ? liveUpdate.previous : null;
  // Subscribing keeps the route active on the server (API.md §7.2).
  const activeRouteId = drawn && routeState.status === "success" ? drawn.routeId : null;
  const livePaused = drawn !== null && (liveStatus === "reconnecting" || liveStatus === "offline");

  function handleRouteUpdate(message: RouteUpdateMessage) {
    route.applyLiveUpdate(message);
    setPulseEdgeIds([message.causeEdgeId]);
    setRightOpen(true);
    if (message.type === "REROUTED") {
      const text = reroutedMessage(message.causeLabel);
      setAnnouncement(text);
      showToast({ tone: "warning", message: text });
      setSelectedStep(null);
      setGhostRoute(drawn);
      setTimeout(() => setGhostRoute(null), REROUTE_GHOST_MS);
    } else {
      setAnnouncement(ROUTE_MESSAGES.reroutedBlocked);
    }
  }
  useRouteUpdates(activeRouteId, handleRouteUpdate);
  // ARCHITECTURE.md §4.4: after a reconnect, re-request the route (the server lost it).
  useOnRealtimeReconnect(() => {
    if (drawn || blockedRoute) route.retry();
  });

  const canRequest = mapReady && from !== null && to !== null && !isCalculating;

  // Esc leaves map-pick mode.
  useEffect(() => {
    if (pickingRole === null) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPickingRole(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pickingRole]);

  async function getRoute(relaxed = false) {
    if (!from || !to || buildingId === null) return;
    const sentPreferences: Preferences = relaxed
      ? {
          wheelchairAccessible: false,
          avoidStairs: false,
          preferElevator: preferences.preferElevator,
        }
      : preferences;
    setSelectedStep(null);
    setPulseEdgeIds([]);
    const response = await route.request(
      {
        buildingId,
        sourceNodeId: from.nodeId,
        destinationNodeId: to.nodeId,
        destinationLocationId: to.locationId,
        algorithm: session.algorithm,
        preferences: sentPreferences,
      },
      { inputKey, relaxed },
    );
    // Every outcome shows in the route panel, so open its drawer (bp.md–bp.xl) for no-route,
    // "already there" and errors too — not only for a found route.
    setRightOpen(true);
    if (!response) {
      setAnnouncement(ROUTE_MESSAGES.failed);
      return;
    }
    if (response.status === "NO_ROUTE") {
      setAnnouncement(
        response.reason === "NO_ACCESSIBLE_ROUTE"
          ? ROUTE_MESSAGES.noAccessible
          : ROUTE_MESSAGES.unreachable,
      );
      // DESIGN.md §8.3: blocked edges pulse once and stay marked.
      setPulseEdgeIds(response.blockedEdgeIds);
      return;
    }
    if (response.alreadyAtDestination) {
      setAnnouncement(ROUTE_MESSAGES.alreadyThere);
      return;
    }
    setAnnouncement(formatRouteAnnouncement(response));
    const firstFloor = response.floorIds[0];
    if (firstFloor !== undefined && firstFloor !== floorId) session.update({ floorId: firstFloor });
  }

  function selectStep(index: number) {
    setSelectedStep(index);
    const step = drawn?.instructions[index];
    if (step && step.floorId !== floorId) session.update({ floorId: step.floorId });
  }

  function pickNode(nodeId: number) {
    if (pickingRole === null) return;
    session.update({ [pickingRole]: { kind: "node", id: nodeId } });
    setAnnouncement(pickingRole === "from" ? "Start set." : "Destination set.");
    setPickingRole(null);
  }

  const focusNodeIds =
    drawn && selectedStep !== null
      ? stepNodeIds(drawn.nodeIds, drawn.instructions, selectedStep)
      : null;
  const routeFloorIds = new Set(drawn?.floorIds ?? []);
  const floorOptions = floors.map((floor) => ({
    id: floor.id,
    level: floor.level,
    shortLabel: floor.shortLabel,
    name: floor.name,
    onRoute: routeFloorIds.has(floor.id),
  }));
  const currentFloor = floors.find((floor) => floor.id === floorId) ?? null;
  const emptyFloor =
    mapData !== null &&
    floorId !== null &&
    !mapData.nodes.some((node) => node.floorId === floorId) &&
    !mapData.locations.some((location) => location.floorId === floorId);

  const algorithmLabel = ALGORITHM_LABEL[session.algorithm];
  const disabledReason = !mapReady
    ? null
    : !from && !to
      ? "Choose a start and destination to get a route."
      : !from
        ? "Choose a start."
        : !to
          ? "Choose a destination."
          : null;

  /* ---------------------------------- Planner (left panel) --------------------------------- */
  const planner = (
    <div className="flex min-h-full flex-col">
      <div className="flex flex-1 flex-col gap-6 p-4">
        <section aria-labelledby="route-heading" className="flex flex-col gap-3">
          <h2 id="route-heading" className="text-overline text-fg-secondary uppercase">
            Route
          </h2>
          <EndpointsBlock
            buildingId={buildingId}
            from={from}
            to={to}
            locations={locations}
            floors={floors}
            disabled={!mapReady}
            pickingRole={pickingRole}
            onSelectLocation={(role, locationId) =>
              session.update({ [role]: { kind: "location", id: locationId } })
            }
            onClear={(role) => session.update({ [role]: null })}
            onSwap={session.swapEndpoints}
            onPickOnMap={(role) => setPickingRole((current) => (current === role ? null : role))}
            errors={{
              from: to && !from ? "Choose a start." : null,
              to: from && !to ? "Choose a destination." : null,
            }}
          />
        </section>
        {/* DESIGN.md §11.5: the wheelchair switch is on the first screen at every breakpoint. */}
        <PreferenceToggles
          preferences={session.preferences}
          onChange={session.setPreferences}
          disabled={!mapReady}
        />
        <section aria-labelledby="algorithm-heading" className="flex flex-col gap-2">
          <h2 id="algorithm-heading" className="text-overline text-fg-secondary uppercase">
            Algorithm
          </h2>
          <SegmentedControl
            label="Algorithm"
            options={ALGORITHM_OPTIONS}
            value={session.algorithm}
            onValueChange={(algorithm) => session.update({ algorithm })}
            fullWidth
            disabled={!mapReady}
          />
        </section>
      </div>
      {/* Sticky so Get route stays visible while the panel scrolls (DESIGN.md §12.2). */}
      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line-subtle bg-surface-raised p-4">
        <Button
          variant="primary"
          size="lg"
          fullWidth
          loading={isCalculating}
          disabled={!canRequest}
          aria-describedby={disabledReason || outOfDate ? "get-route-hint" : undefined}
          onClick={() => {
            setMobileCardOpen(false);
            void getRoute();
          }}
        >
          Get route
        </Button>
        {disabledReason || outOfDate ? (
          <p id="get-route-hint" className="text-caption text-fg-secondary">
            {disabledReason ?? ROUTE_MESSAGES.outOfDate}
          </p>
        ) : null}
      </div>
    </div>
  );

  /* ---------------------------------- Route details (right) -------------------------------- */
  const routePanel = (
    <RoutePanel
      state={routeState}
      floors={floors}
      edges={mapData?.edges ?? []}
      algorithmLabel={algorithmLabel}
      outOfDate={outOfDate}
      livePaused={livePaused}
      selectedStep={selectedStep}
      onSelectStep={selectStep}
      onShowWithStairs={() => void getRoute(true)}
      onRetry={route.retry}
    />
  );

  /* ------------------------------------------ Map ------------------------------------------ */
  const overlays = (
    <>
      <div className="absolute top-3 right-3 flex flex-col items-end gap-3">
        <MapViewToggle
          view={session.view}
          webglAvailable={webglAvailable}
          onChange={(view) => session.update({ view })}
        />
        {/* Desktop: floor selector on the right edge; phone: left edge, clear of the sheet. */}
        {isDesktop && floors.length > 1 ? (
          <FloorSelector
            floors={floorOptions}
            selectedFloorId={floorId}
            onSelect={(id) => session.update({ floorId: id })}
          />
        ) : null}
      </div>
      {!isDesktop && floors.length > 1 ? (
        <div className="absolute top-1/2 left-3 -translate-y-1/2">
          <FloorSelector
            floors={floorOptions}
            selectedFloorId={floorId}
            onSelect={(id) => session.update({ floorId: id })}
          />
        </div>
      ) : null}
      {pickingRole ? (
        <div className="absolute inset-x-0 bottom-16 mx-auto w-fit max-w-full px-3">
          <div className="rounded-md bg-surface-raised shadow-level-3">
            <Banner
              tone="info"
              live="status"
              action={
                <Button
                  size="sm"
                  variant="ghost"
                  leadingIcon={<X className="size-icon-sm" />}
                  onClick={() => setPickingRole(null)}
                >
                  Cancel
                </Button>
              }
            >
              {PICK_PROMPT[pickingRole]}
            </Banner>
          </div>
        </div>
      ) : null}
    </>
  );

  // Frame the route in the part of the map not covered by the drawer or bottom sheet.
  const fitInsets = mapInsetsForLayout({ isDesktop, isWide, detailOpen: rightOpen });

  let mapElement = null;
  if (mapData && floorId !== null) {
    const mapProps = {
      building: mapData.building,
      floors: mapData.floors,
      nodes: mapData.nodes,
      edges: mapData.edges,
      locations: mapData.locations,
      selectedFloorId: floorId,
      route: isCalculating ? null : drawn,
      onFloorChange: (id: number) => session.update({ floorId: id }),
    };
    const flat = (
      <FloorPlanMap
        {...mapProps}
        previousRoute={isCalculating ? drawn : (blockedRoute ?? ghostRoute)}
        fitInsets={fitInsets}
        focusNodeIds={focusNodeIds}
        pulseEdgeIds={pulseEdgeIds}
        pickMode={pickingRole !== null}
        onNodePick={pickNode}
        overlays={overlays}
        className="size-full"
      />
    );
    mapElement =
      session.view === "3d" ? (
        <div className="relative size-full">
          <BuildingScene3D
            {...mapProps}
            fitInsets={fitInsets}
            previousRoute={isCalculating ? drawn : (blockedRoute ?? ghostRoute)}
            pulseEdgeIds={pulseEdgeIds}
            className="size-full"
            fallback={flat}
            onFallback={() => {
              showToast({
                tone: "warning",
                message: "3D view isn't available. Showing the 2D map.",
              });
              session.update({ view: "2d" });
            }}
          />
          <div className="pointer-events-none absolute inset-0 [&>*]:pointer-events-auto">
            {overlays}
          </div>
        </div>
      ) : (
        flat
      );
  }

  const mapArea = (
    <MapStage
      status={mapStatus === "error" && !mapData ? "error" : mapData ? "ready" : "loading"}
      onRetry={onRetryMap}
      emptyFloor={emptyFloor}
    >
      {mapElement}
    </MapStage>
  );

  /* ------------------------------------- Phone layout -------------------------------------- */
  const mobileCard = mobileCardOpen ? (
    <div className="max-h-[calc(100dvh-var(--spacing-topbar)-var(--spacing-sheet-peek)-var(--spacing-4))] overflow-y-auto rounded-lg border border-line-strong bg-surface-raised shadow-level-4">
      {planner}
      {drawn || routeState.status !== "idle" ? (
        <div className="px-4 pb-4">
          <Button variant="ghost" size="sm" fullWidth onClick={() => setMobileCardOpen(false)}>
            Hide route options
          </Button>
        </div>
      ) : null}
    </div>
  ) : (
    <button
      type="button"
      onClick={() => setMobileCardOpen(true)}
      className="flex min-h-touch w-full items-center gap-2 rounded-lg border border-line-strong bg-surface-raised px-4 py-2 text-left shadow-level-3"
    >
      <span className="min-w-0 flex-1 truncate text-small text-fg-primary">
        {from?.label ?? "Choose a start"} → {to?.label ?? "Choose a destination"}
      </span>
      <Pencil aria-hidden="true" className="size-icon-sm shrink-0 text-fg-secondary" />
      <span className="sr-only">Edit route</span>
    </button>
  );

  const nextStep = drawn?.instructions[selectedStep ?? 0];
  const mobileSheet = (
    <div className="flex flex-col gap-4">
      {drawn ? (
        <p className="flex items-center gap-2 text-small text-fg-primary">
          <span className="font-mono figures-tabular">{formatDistance(drawn.distanceMeters)}</span>
          <span aria-hidden="true" className="text-fg-secondary">
            ·
          </span>
          <span className="font-mono figures-tabular">
            {formatDuration(drawn.estimatedTimeSeconds)}
          </span>
          {currentFloor ? <FloorBadge label={currentFloor.shortLabel} size="sm" current /> : null}
          {nextStep ? <span className="min-w-0 flex-1 truncate">{nextStep.text}</span> : null}
        </p>
      ) : null}
      {routePanel}
    </div>
  );

  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <AppShell
        label="Navigate"
        left={isDesktop ? planner : null}
        map={mapArea}
        right={isDesktop ? <div className="p-4">{routePanel}</div> : null}
        rightLabel="Route details"
        rightOpen={rightOpen}
        onRightOpenChange={setRightOpen}
        mobileTop={isDesktop ? null : mobileCard}
        mobileSheet={isDesktop ? null : mobileSheet}
        mobileSheetLabel="Route details"
      />
    </>
  );
}
