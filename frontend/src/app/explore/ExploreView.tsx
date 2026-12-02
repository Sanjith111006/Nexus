"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Building2, MapPinOff, Navigation, SearchX, X } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { PageErrorState } from "@/components/feedback/PageErrorState";
import { useToast } from "@/components/feedback/Toast";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { FloorSelector } from "@/components/floor/FloorSelector";
import { AppShell } from "@/components/layout/AppShell";
import { PageShell } from "@/components/layout/PageShell";
import { FloorPlanMap } from "@/components/map2d/FloorPlanMap";
import { BuildingScene3D } from "@/components/map3d/BuildingScene3D";
import {
  LOCATION_TYPE_LABEL,
  LOCATION_TYPE_PLURAL,
  LocationTypeIcon,
} from "@/components/navigation/LocationTypeIcon";
import { MapStage, MapViewToggle } from "@/components/navigation/MapStage";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import type { SheetSnap } from "@/components/ui/Sheet";
import { useActiveBuilding } from "@/hooks/useActiveBuilding";
import { useLiveBuildingMap } from "@/hooks/useLiveBuildingMap";
import { MEDIA, useMediaQuery } from "@/hooks/useMediaQuery";
import type { BuildingMap, Floor, Location, LocationType } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { isWebGLAvailable } from "@/lib/map/webgl";
import { defaultFloorId, sortedFloors } from "@/state/endpoints";
import { navigateHref, parseId, type MapView } from "@/state/navigateParams";

const noSubscription = () => () => undefined;

const LOCATION_TYPES: readonly LocationType[] = [
  "ROOM",
  "LAB",
  "OFFICE",
  "CLASSROOM",
  "RESTROOM",
  "FACILITY",
  "ENTRANCE",
  "OTHER",
];

function parseType(value: string | null): LocationType | null {
  const upper = value?.toUpperCase();
  return LOCATION_TYPES.find((type) => type === upper) ?? null;
}

interface ExploreParams {
  readonly buildingId: number | null;
  readonly floorId: number | null;
  readonly type: LocationType | null;
  readonly placeId: number | null;
  readonly view: MapView;
}

/** `/explore?building=1&floor=2&type=lab&place=31&view=3d` — shareable, IDs only. */
function useExploreParams() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const params: ExploreParams = {
    buildingId: parseId(searchParams.get("building")),
    floorId: parseId(searchParams.get("floor")),
    type: parseType(searchParams.get("type")),
    placeId: parseId(searchParams.get("place")),
    view: searchParams.get("view") === "3d" ? "3d" : "2d",
  };
  function update(patch: Partial<ExploreParams>) {
    const next = { ...params, ...patch };
    const query = new URLSearchParams();
    if (next.buildingId !== null) query.set("building", String(next.buildingId));
    if (next.floorId !== null) query.set("floor", String(next.floorId));
    if (next.type !== null) query.set("type", next.type.toLowerCase());
    if (next.placeId !== null) query.set("place", String(next.placeId));
    if (next.view === "3d") query.set("view", "3d");
    const search = query.toString();
    router.replace(search ? `${pathname}?${search}` : pathname, { scroll: false });
  }
  return { params, update };
}

/** `/explore` — journey J4 (PRD §6.3, DESIGN.md §10.2, §12.3, IMPLEMENTATION_PLAN Phase 13). */
export function ExploreView() {
  const { params, update } = useExploreParams();
  const active = useActiveBuilding(params.buildingId);
  const map = useLiveBuildingMap(active.buildingId);

  if (active.noBuildings) {
    return (
      <PageShell width="landing">
        <EmptyState icon={Building2} headingLevel={1} title="No buildings are available yet." />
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
          <PageErrorState title="Couldn't load the buildings." onRetry={active.retry} />
        )}
      </PageShell>
    );
  }
  return (
    <ExploreWorkspace
      params={params}
      update={update}
      mapData={map.data}
      mapFailed={map.status === "error" && map.data === null}
      onRetryMap={map.retry}
    />
  );
}

interface WorkspaceProps {
  readonly params: ExploreParams;
  readonly update: (patch: Partial<ExploreParams>) => void;
  readonly mapData: BuildingMap | null;
  readonly mapFailed: boolean;
  readonly onRetryMap: () => void;
}

function ExploreWorkspace({ params, update, mapData, mapFailed, onRetryMap }: WorkspaceProps) {
  const isWide = useMediaQuery(MEDIA.lg);
  const webglAvailable = useSyncExternalStore(noSubscription, isWebGLAvailable, () => false);
  const { showToast } = useToast();
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("peek");

  const floors = useMemo(() => sortedFloors(mapData?.floors ?? []), [mapData]);
  const floorId = defaultFloorId(floors, params.floorId, null);
  const floor = floors.find((candidate) => candidate.id === floorId) ?? null;
  const floorLocations = useMemo(
    () =>
      (mapData?.locations ?? [])
        .filter((location) => location.floorId === floorId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [mapData, floorId],
  );
  const visible = params.type
    ? floorLocations.filter((location) => location.type === params.type)
    : floorLocations;
  const typesOnFloor = LOCATION_TYPES.filter((type) =>
    floorLocations.some((location) => location.type === type),
  );
  const selected = mapData?.locations.find((location) => location.id === params.placeId) ?? null;
  const blockedFloorIds = useMemo(() => {
    if (!mapData) return new Set<number>();
    const nodeFloor = new Map(mapData.nodes.map((node) => [node.id, node.floorId]));
    return new Set(
      mapData.edges
        .filter((edge) => edge.blocked || !edge.available)
        .flatMap((edge) => [nodeFloor.get(edge.sourceNodeId), nodeFloor.get(edge.targetNodeId)])
        .filter((id): id is number => id !== undefined),
    );
  }, [mapData]);

  function selectLocation(locationId: number) {
    const location = mapData?.locations.find((candidate) => candidate.id === locationId);
    if (!location) return;
    update({ placeId: locationId, floorId: location.floorId });
    if (!isWide) setSheetSnap("half");
  }

  function changeFloor(id: number) {
    update({ floorId: id, placeId: null });
  }

  const floorOptions = floors.map((candidate) => ({
    id: candidate.id,
    level: candidate.level,
    shortLabel: candidate.shortLabel,
    name: candidate.name,
    hasBlockage: blockedFloorIds.has(candidate.id),
  }));

  /* --------------------------------------- Place list -------------------------------------- */
  const placeList = (
    <div className="flex flex-col gap-4">
      {floor ? (
        <h2 className="flex items-center gap-3 text-h2 text-fg-primary">
          <FloorBadge label={floor.shortLabel} size="lg" current />
          {floor.name}
        </h2>
      ) : null}
      {typesOnFloor.length > 1 ? (
        <div role="group" aria-label="Filter by type" className="flex flex-wrap gap-2">
          <FilterChip pressed={params.type === null} onClick={() => update({ type: null })}>
            All
          </FilterChip>
          {typesOnFloor.map((type) => (
            <FilterChip
              key={type}
              pressed={params.type === type}
              onClick={() => update({ type: params.type === type ? null : type })}
            >
              {LOCATION_TYPE_LABEL[type]}
            </FilterChip>
          ))}
        </div>
      ) : null}
      {mapData === null ? null : floorLocations.length === 0 ? (
        <EmptyState icon={MapPinOff} headingLevel={3} title="No places on this floor yet." />
      ) : visible.length === 0 && params.type ? (
        <EmptyState
          icon={SearchX}
          headingLevel={3}
          title={`No ${LOCATION_TYPE_PLURAL[params.type]} on this floor.`}
          action={
            <Button variant="secondary" onClick={() => update({ type: null })}>
              Clear filter
            </Button>
          }
        />
      ) : (
        // DESIGN.md §11.1: the list is the map's text equivalent, reachable before the canvas.
        <ul aria-label={`Places on ${floor?.name ?? "this floor"}`} className="flex flex-col gap-1">
          {visible.map((location) => (
            <li key={location.id}>
              <button
                type="button"
                aria-current={location.id === params.placeId ? "true" : undefined}
                onClick={() => selectLocation(location.id)}
                className={cn(
                  "flex min-h-touch w-full items-center gap-3 rounded-md border-l-3 px-3 py-2 text-left transition-colors motion-instant",
                  location.id === params.placeId
                    ? "border-accent bg-surface-selected"
                    : "border-transparent hover:bg-surface-hover",
                )}
              >
                <LocationTypeIcon type={location.type} />
                <span className="min-w-0 flex-1 truncate text-body text-fg-primary">
                  {location.name}
                </span>
                {location.roomCode ? (
                  <span className="font-mono text-data-sm text-fg-secondary">
                    {location.roomCode}
                  </span>
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  const details =
    selected && mapData ? (
      <LocationDetails
        location={selected}
        floor={floors.find((candidate) => candidate.id === selected.floorId) ?? null}
        buildingId={mapData.building.id}
        onClose={() => update({ placeId: null })}
      />
    ) : null;

  /* ------------------------------------------ Map ------------------------------------------ */
  const overlays = (
    <>
      <div className="absolute top-3 right-3 flex flex-col items-end gap-3">
        <MapViewToggle
          view={params.view}
          webglAvailable={webglAvailable}
          onChange={(view) => update({ view })}
        />
        {floors.length > 1 ? (
          <FloorSelector floors={floorOptions} selectedFloorId={floorId} onSelect={changeFloor} />
        ) : null}
      </div>
      {/* Desktop details card over the map, next to the list (DESIGN.md §12.3). */}
      {isWide && details ? (
        <div className="absolute top-3 left-3 w-panel max-w-[calc(100%-var(--spacing-16))] rounded-lg border border-line-strong bg-surface-raised p-4 shadow-level-3">
          {details}
        </div>
      ) : null}
    </>
  );

  let mapElement = null;
  if (mapData && floorId !== null) {
    const mapProps = {
      building: mapData.building,
      floors: mapData.floors,
      nodes: mapData.nodes,
      edges: mapData.edges,
      locations: mapData.locations,
      selectedFloorId: floorId,
      selectedLocationId: params.placeId,
      onLocationSelect: selectLocation,
      onFloorChange: changeFloor,
    };
    const flat = <FloorPlanMap {...mapProps} overlays={overlays} className="size-full" />;
    mapElement =
      params.view === "3d" ? (
        <div className="relative size-full">
          <BuildingScene3D
            {...mapProps}
            className="size-full"
            fallback={flat}
            onFallback={() => {
              showToast({
                tone: "warning",
                message: "3D view isn't available. Showing the 2D map.",
              });
              update({ view: "2d" });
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

  return (
    <AppShell
      label="Explore"
      left={isWide ? <div className="p-4">{placeList}</div> : null}
      map={
        <MapStage
          status={mapFailed ? "error" : mapData ? "ready" : "loading"}
          onRetry={onRetryMap}
          emptyFloor={
            mapData !== null &&
            floorLocations.length === 0 &&
            !mapData.nodes.some((node) => node.floorId === floorId)
          }
        >
          {mapElement}
        </MapStage>
      }
      mobileSheet={isWide ? null : (details ?? placeList)}
      mobileSheetLabel={selected ? selected.name : "Places"}
      sheetSnap={sheetSnap}
      onSheetSnapChange={setSheetSnap}
      compactUntil="lg"
    />
  );
}

function FilterChip({
  pressed,
  onClick,
  children,
}: {
  readonly pressed: boolean;
  readonly onClick: () => void;
  readonly children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "inline-flex h-control-sm items-center rounded-full border px-3 text-small transition-colors motion-instant",
        pressed
          ? "border-accent bg-surface-selected text-accent"
          : "border-line-strong text-fg-secondary hover:bg-surface-hover hover:text-fg-primary",
      )}
    >
      {children}
    </button>
  );
}

/** Location details with "Navigate here" (PRD §6.3, DESIGN.md §12.3). */
function LocationDetails({
  location,
  floor,
  buildingId,
  onClose,
}: {
  readonly location: Location;
  readonly floor: Floor | null;
  readonly buildingId: number;
  readonly onClose: () => void;
}) {
  return (
    <section aria-labelledby="place-title" className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <LocationTypeIcon type={location.type} className="mt-1" />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id="place-title" className="text-h3 text-fg-primary">
            {location.name}
          </h2>
          <p className="flex flex-wrap items-center gap-2 text-small text-fg-secondary">
            {location.roomCode ? (
              <span className="font-mono text-data-sm">{location.roomCode}</span>
            ) : null}
            <span>{LOCATION_TYPE_LABEL[location.type]}</span>
            {floor ? (
              <span className="inline-flex items-center gap-1">
                <FloorBadge label={floor.shortLabel} size="sm" />
                {floor.name}
              </span>
            ) : null}
          </p>
        </div>
        <IconButton
          label="Close details"
          size="sm"
          icon={<X className="size-icon-md" />}
          onClick={onClose}
        />
      </div>
      {location.description ? (
        <p className="max-w-prose text-small text-fg-primary">{location.description}</p>
      ) : null}
      <Button asChild variant="primary" fullWidth>
        <Link href={navigateHref(buildingId, { kind: "location", id: location.id })}>
          <Navigation aria-hidden="true" className="size-icon-sm" />
          Navigate here
        </Link>
      </Button>
    </section>
  );
}
