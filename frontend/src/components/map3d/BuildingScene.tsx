"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import {
  BoxGeometry,
  CurvePath,
  EdgesGeometry,
  LineCurve3,
  MathUtils,
  type Mesh,
  PerspectiveCamera,
  Spherical,
  type TubeGeometry,
  Vector3,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/cn";
import { indexById, midpoint, routeDrawDurationMs } from "@/lib/map/geometry";
import {
  cameraForFloor,
  FLOOR_SLAB_THICKNESS_METERS,
  floorOpacity,
  floorSlabBox,
  isSegmentActive,
  nodePosition,
  roomBox,
  revealWindows,
  routeLength3D,
  routeSegments3D,
  sceneFrame,
  type RevealWindow,
  type SceneFrame,
  type Vec3,
} from "@/lib/map/scene3d";
import type {
  MapBuilding,
  MapEdge,
  MapFloor,
  MapLocation,
  MapNode,
  MapRoute,
} from "@/lib/map/types";
import type { Insets } from "@/lib/map/viewTransform";

/**
 * IC1 extension for the 3D view (T19.1): the same inputs as `FloorPlanMap`, minus the 2D-only
 * layers. Props only — no fetching, no route computation.
 */
export interface BuildingSceneProps {
  readonly building: MapBuilding;
  readonly floors: readonly MapFloor[];
  readonly nodes: readonly MapNode[];
  readonly edges: readonly MapEdge[];
  readonly locations: readonly MapLocation[];
  /** The focused floor; other floors fade to 25 % (DESIGN.md §9.5). */
  readonly selectedFloorId: number;
  readonly route?: MapRoute | null;
  /** Previous route shown inactive during a reroute (DESIGN.md §9.6), as in 2D. */
  readonly previousRoute?: MapRoute | null;
  /** Blocked edges whose marker pulses once (reroute step 2). */
  readonly pulseEdgeIds?: readonly number[];
  readonly selectedLocationId?: number | null;
  readonly onLocationSelect?: (locationId: number) => void;
  readonly onFloorChange?: (floorId: number) => void;
  /** Canvas edges covered by page UI; the building is framed in the rest (same as 2D). */
  readonly fitInsets?: Insets | null;
  readonly className?: string;
}

/** Keyboard step sizes (DESIGN.md §9.3: Q/E rotate, W/S tilt, +/− zoom, arrows pan, 0 reset). */
const ROTATE_STEP_RADIANS = MathUtils.degToRad(15);
const TILT_STEP_RADIANS = MathUtils.degToRad(8);
const ZOOM_STEP = 1.2;
const PAN_STEP_METERS = 2;
/** `motion.slow` camera ease, expressed as the fraction of the remaining move per frame. */
const CAMERA_EASE_PER_FRAME = 0.12;
const CAMERA_SETTLED_METERS = 0.01;
const ROUTE_RADIUS_METERS = 0.25;
const TUBE_RADIAL_SEGMENTS = 8;
const BLOCKED_PULSE_MS = 600;
/** `map.route.inactive`: accent at 35 %. */
const INACTIVE_ROUTE_OPACITY = 0.35;
const BLOCKED_PULSE_SCALE = 1.3;
const DEFAULT_FOV_DEGREES = 45;
/** Half a floor badge plus a little margin, so a clamped badge is fully visible. */
const LABEL_EDGE_PIXELS = 24;
/** Floor badge (`size.badge.md`) plus a 4 px gap. */
const LABEL_STACK_PIXELS = 32;
const MARKER_RADIUS_METERS = 0.45;

interface Palette {
  readonly floor: string;
  readonly room: string;
  readonly roomHover: string;
  readonly wall: string;
  readonly accent: string;
  readonly accentSecondary: string;
  readonly success: string;
  readonly danger: string;
  readonly background: string;
}

const TOKEN_NAMES: Record<keyof Palette, string> = {
  floor: "--color-map-floor",
  room: "--color-map-room",
  roomHover: "--color-map-room-hover",
  wall: "--color-map-wall",
  accent: "--color-accent",
  accentSecondary: "--color-accent-secondary",
  success: "--color-success",
  danger: "--color-danger",
  background: "--color-surface-base",
};

/** Three.js needs concrete colours; read them from the DESIGN.md tokens at runtime. */
function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const entries = Object.entries(TOKEN_NAMES).map(([key, token]) => [
    key,
    style.getPropertyValue(token).trim() || "#808080",
  ]);
  return Object.fromEntries(entries) as unknown as Palette;
}

function toVector(point: Vec3): Vector3 {
  return new Vector3(point[0], point[1], point[2]);
}

function polylineCurve(points: readonly Vec3[]): CurvePath<Vector3> {
  const path = new CurvePath<Vector3>();
  for (let index = 1; index < points.length; index += 1) {
    const from = points[index - 1];
    const to = points[index];
    if (from && to) {
      path.add(new LineCurve3(toVector(from), toVector(to)));
    }
  }
  return path;
}

/** Orbit controls bound to the R3F camera, eased to frame the focused floor. */
function CameraRig({
  frame,
  focusFloor,
  reducedMotion,
  onControls,
  resetVersion,
  insetRight,
  insetBottom,
}: {
  readonly frame: SceneFrame;
  readonly focusFloor: MapFloor | null;
  readonly reducedMotion: boolean;
  readonly insetRight: number;
  readonly insetBottom: number;
  /** Receives the controls for keyboard handling outside the canvas (stable callback). */
  readonly onControls: (controls: OrbitControls | null) => void;
  readonly resetVersion: number;
}) {
  const { camera, gl, size } = useThree();
  const goal = useRef<{ target: Vector3; position: Vector3 } | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  useEffect(() => {
    const controls = new OrbitControls(camera, gl.domElement);
    controls.enableDamping = !reducedMotion;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = frame.span * 0.2;
    controls.maxDistance = frame.span * 3;
    controlsRef.current = controls;
    onControls(controls);
    return () => {
      controls.dispose();
      controlsRef.current = null;
      onControls(null);
    };
  }, [camera, gl, frame.span, reducedMotion, onControls]);

  // Shift the projection centre into the uncovered part of the canvas (a drawer or sheet).
  const right = Math.min(insetRight, size.width * 0.6);
  const bottom = Math.min(insetBottom, size.height * 0.6);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) {
      return;
    }
    if (right > 0 || bottom > 0) {
      camera.setViewOffset(size.width, size.height, right / 2, bottom / 2, size.width, size.height);
    } else {
      camera.clearViewOffset();
    }
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, right, bottom]);

  const fovDegrees = camera instanceof PerspectiveCamera ? camera.fov : DEFAULT_FOV_DEGREES;
  const aspect = (size.width - right) / Math.max(1, size.height - bottom);
  useEffect(() => {
    const view = cameraForFloor(frame, focusFloor, { aspect, fovDegrees });
    goal.current = { target: toVector(view.target), position: toVector(view.position) };
  }, [frame, focusFloor, resetVersion, aspect, fovDegrees]);

  useFrame(() => {
    const controls = controlsRef.current;
    const target = goal.current;
    if (controls && target) {
      const ease = reducedMotion ? 1 : CAMERA_EASE_PER_FRAME;
      controls.target.lerp(target.target, ease);
      camera.position.lerp(target.position, ease);
      if (
        controls.target.distanceTo(target.target) < CAMERA_SETTLED_METERS &&
        camera.position.distanceTo(target.position) < CAMERA_SETTLED_METERS
      ) {
        goal.current = null;
      }
    }
    controls?.update();
  });

  return null;
}

/** Positions the DOM floor badges over each slab's front-left corner every frame. */
function FloorLabelProjector({
  anchors,
  labels,
  insetRight,
  insetBottom,
}: {
  /** In ascending floor level order (the `/map` floor order). */
  readonly anchors: ReadonlyMap<number, Vector3>;
  readonly labels: RefObject<Map<number, HTMLElement>>;
  readonly insetRight: number;
  readonly insetBottom: number;
}) {
  const { camera, size } = useThree();
  const scratch = useMemo(() => new Vector3(), []);
  useFrame(() => {
    let belowY: number | null = null;
    for (const [floorId, anchor] of anchors) {
      const element = labels.current.get(floorId);
      if (!element) {
        continue;
      }
      scratch.copy(anchor).project(camera);
      // Keep badges inside the visible part of the canvas even when their corner is not.
      const x = MathUtils.clamp(
        ((scratch.x + 1) / 2) * size.width,
        LABEL_EDGE_PIXELS,
        Math.max(LABEL_EDGE_PIXELS, size.width - insetRight - LABEL_EDGE_PIXELS),
      );
      const projectedY = MathUtils.clamp(
        ((1 - scratch.y) / 2) * size.height,
        LABEL_EDGE_PIXELS,
        Math.max(LABEL_EDGE_PIXELS, size.height - insetBottom - LABEL_EDGE_PIXELS),
      );
      // Anchors are in ascending floor order: keep each badge clear above the one below.
      const y: number =
        belowY === null ? projectedY : Math.min(projectedY, belowY - LABEL_STACK_PIXELS);
      belowY = y;
      element.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      element.style.visibility = scratch.z < 1 ? "visible" : "hidden";
    }
  });
  return null;
}

function FloorModel({
  frame,
  floor,
  locations,
  opacity,
  palette,
  selectedLocationId,
  onLocationSelect,
}: {
  readonly frame: SceneFrame;
  readonly floor: MapFloor;
  readonly locations: readonly MapLocation[];
  readonly opacity: number;
  readonly palette: Palette;
  readonly selectedLocationId: number | null;
  readonly onLocationSelect?: ((locationId: number) => void) | undefined;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const slab = floorSlabBox(frame, floor);
  // Outline the slab in the wall colour so floors read against the dark background.
  const { widthMeters, depthMeters } = floor;
  const outline = useMemo(() => {
    const box = new BoxGeometry(widthMeters, FLOOR_SLAB_THICKNESS_METERS, depthMeters);
    const edges = new EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [widthMeters, depthMeters]);
  useEffect(() => () => outline.dispose(), [outline]);
  const transparent = opacity < 1;
  const interactive = opacity === 1 && onLocationSelect !== undefined;
  return (
    <group>
      <mesh position={[...slab.centre]}>
        <boxGeometry args={[...slab.size]} />
        <meshStandardMaterial
          color={palette.floor}
          transparent={transparent}
          opacity={opacity}
          depthWrite={!transparent}
        />
      </mesh>
      <lineSegments position={[...slab.centre]} geometry={outline}>
        <lineBasicMaterial color={palette.wall} transparent={transparent} opacity={opacity} />
      </lineSegments>
      {locations.map((location) => {
        const box = roomBox(frame, floor, location);
        const isSelected = location.id === selectedLocationId;
        const colour = isSelected
          ? palette.accent
          : hovered === location.id
            ? palette.roomHover
            : palette.room;
        return (
          <mesh
            key={location.id}
            position={[...box.centre]}
            {...(interactive
              ? {
                  onClick: (event: ThreeEvent<MouseEvent>) => {
                    event.stopPropagation();
                    onLocationSelect?.(location.id);
                  },
                  onPointerOver: () => setHovered(location.id),
                  onPointerOut: () => setHovered(null),
                }
              : {})}
          >
            <boxGeometry args={[...box.size]} />
            <meshStandardMaterial
              color={colour}
              emissive={isSelected ? palette.accent : palette.wall}
              emissiveIntensity={isSelected ? 0.25 : 0.08}
              transparent={transparent}
              opacity={opacity}
              depthWrite={!transparent}
            />
          </mesh>
        );
      })}
    </group>
  );
}

function Tube({
  points,
  colour,
  opacity,
  radius = ROUTE_RADIUS_METERS,
  reveal = null,
}: {
  readonly points: readonly Vec3[];
  readonly colour: string;
  readonly opacity: number;
  readonly radius?: number;
  /** Draw on from the first point to the last within this window (route draw-on). */
  readonly reveal?: RevealWindow | null;
}) {
  const curve = useMemo(() => polylineCurve(points), [points]);
  const segments = Math.max(8, (points.length - 1) * 8);
  const geometry = useRef<TubeGeometry>(null);
  const startedAt = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const tube = geometry.current;
    if (!tube || reveal === null) {
      return;
    }
    const indexCount = tube.index?.count ?? 0;
    const now = clock.getElapsedTime() * 1000;
    startedAt.current ??= now;
    const elapsed = now - startedAt.current - reveal.delayMs;
    const progress =
      reveal.durationMs <= 0
        ? elapsed >= 0
          ? 1
          : 0
        : MathUtils.clamp(elapsed / reveal.durationMs, 0, 1);
    // Tube indices run along the path, so a growing draw range extends the line forwards.
    const radialFaces = TUBE_RADIAL_SEGMENTS * 6;
    tube.setDrawRange(0, Math.floor((indexCount / radialFaces) * progress) * radialFaces);
  });
  return (
    <mesh>
      <tubeGeometry ref={geometry} args={[curve, segments, radius, TUBE_RADIAL_SEGMENTS, false]} />
      <meshBasicMaterial color={colour} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}

function Marker({
  position,
  colour,
  pulse = false,
}: {
  readonly position: Vec3 | null;
  readonly colour: string;
  /** One 600 ms scale pulse, 1 → 1.3 → 1, when it mounts (DESIGN.md §9.6 step 2). */
  readonly pulse?: boolean;
}) {
  const mesh = useRef<Mesh>(null);
  const startedAt = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const sphere = mesh.current;
    if (!sphere || !pulse) {
      return;
    }
    const now = clock.getElapsedTime() * 1000;
    startedAt.current ??= now;
    const t = Math.min(1, (now - startedAt.current) / BLOCKED_PULSE_MS);
    sphere.scale.setScalar(1 + (BLOCKED_PULSE_SCALE - 1) * Math.sin(Math.PI * t));
  });
  if (position === null) {
    return null;
  }
  return (
    <mesh ref={mesh} position={[position[0], position[1] + MARKER_RADIUS_METERS, position[2]]}>
      <sphereGeometry args={[MARKER_RADIUS_METERS, 16, 16]} />
      <meshBasicMaterial color={colour} />
    </mesh>
  );
}

function adjustOrbit(
  controls: OrbitControls | null,
  change: { theta?: number; phi?: number; radiusFactor?: number; pan?: Vector3 },
) {
  if (!controls) {
    return false;
  }
  const camera = controls.object;
  const offset = camera.position.clone().sub(controls.target);
  const spherical = new Spherical().setFromVector3(offset);
  spherical.theta += change.theta ?? 0;
  spherical.phi = MathUtils.clamp(spherical.phi + (change.phi ?? 0), 0.1, controls.maxPolarAngle);
  spherical.radius = MathUtils.clamp(
    spherical.radius * (change.radiusFactor ?? 1),
    controls.minDistance,
    controls.maxDistance,
  );
  if (change.pan) {
    // Pan in the camera's ground-plane frame so "left" always means screen-left.
    const forward = new Vector3();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const right = new Vector3().crossVectors(forward, camera.up).normalize();
    controls.target.addScaledVector(right, change.pan.x).addScaledVector(forward, change.pan.z);
  }
  camera.position.copy(controls.target).add(new Vector3().setFromSpherical(spherical));
  controls.update();
  return true;
}

/**
 * Basic 3D building view (PRD FR-MAP-03/04): stacked floor slabs at their elevation, low room
 * boxes, the route across floors with off-focus segments inactive, blocked edges in danger red,
 * and From/To markers. Loaded lazily through `BuildingScene3D` so Three.js stays off the 2D path.
 */
export function BuildingScene({
  building,
  floors,
  nodes,
  edges,
  locations,
  selectedFloorId,
  route = null,
  previousRoute = null,
  pulseEdgeIds = [],
  selectedLocationId = null,
  onLocationSelect,
  onFloorChange,
  fitInsets = null,
  className,
}: BuildingSceneProps) {
  const hintId = `${useId().replace(/[^a-zA-Z0-9_-]/g, "")}-hint`;
  const reducedMotion = useReducedMotion();
  const [palette, setPalette] = useState<Palette | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const onControls = useCallback((controls: OrbitControls | null) => {
    controlsRef.current = controls;
  }, []);
  const labelElements = useRef(new Map<number, HTMLElement>());
  const [resetVersion, setResetVersion] = useState(0);

  useEffect(() => {
    // Read tokens once the stylesheet is applied; colours never change at runtime.
    const frameId = requestAnimationFrame(() => setPalette(readPalette()));
    return () => cancelAnimationFrame(frameId);
  }, []);

  const frame = useMemo(() => sceneFrame(floors), [floors]);
  const floorsById = useMemo(() => indexById(floors), [floors]);
  const nodesById = useMemo(() => indexById(nodes), [nodes]);
  const focusFloor = floorsById.get(selectedFloorId) ?? null;

  const segments = useMemo(
    () => (route ? routeSegments3D(frame, route, nodesById, floorsById) : []),
    [frame, route, nodesById, floorsById],
  );
  const previousSegments = useMemo(
    () => (previousRoute ? routeSegments3D(frame, previousRoute, nodesById, floorsById) : []),
    [frame, previousRoute, nodesById, floorsById],
  );
  // New routes draw on from source to destination; instantly under reduced motion (§9.2).
  const reveals = useMemo(
    () =>
      reducedMotion ? null : revealWindows(segments, routeDrawDurationMs(routeLength3D(segments))),
    [segments, reducedMotion],
  );
  const routeKey = route ? route.edgeIds.join("-") : "none";
  const pulseSet = useMemo(() => new Set(pulseEdgeIds), [pulseEdgeIds]);
  const blockedSegments = useMemo(
    () =>
      edges
        .filter((edge) => edge.blocked)
        .flatMap((edge) => {
          const source = nodesById.get(edge.sourceNodeId);
          const target = nodesById.get(edge.targetNodeId);
          const a = source ? nodePosition(frame, source, floorsById) : null;
          const b = target ? nodePosition(frame, target, floorsById) : null;
          if (!a || !b || !source || !target) {
            return [];
          }
          const mid = midpoint({ x: a[0], y: a[2] }, { x: b[0], y: b[2] });
          const centre: Vec3 = [mid.x, (a[1] + b[1]) / 2, mid.y];
          return [
            { edge, points: [a, b] as const, centre, floorIds: [source.floorId, target.floorId] },
          ];
        }),
    [edges, nodesById, frame, floorsById],
  );
  const endpoints = useMemo(() => {
    const at = (nodeId: number | undefined) => {
      const node = nodeId === undefined ? undefined : nodesById.get(nodeId);
      return node ? nodePosition(frame, node, floorsById) : null;
    };
    return route ? { source: at(route.nodeIds[0]), destination: at(route.nodeIds.at(-1)) } : null;
  }, [route, nodesById, frame, floorsById]);
  const labelAnchors = useMemo(
    () =>
      new Map(
        floors.map((floor) => [
          floor.id,
          toVector(floorSlabBox(frame, floor).centre).add(
            new Vector3(-floor.widthMeters / 2, 0, floor.depthMeters / 2),
          ),
        ]),
      ),
    [floors, frame],
  );
  const routeFloorIds = useMemo(() => new Set(segments.flatMap((s) => s.floorIds)), [segments]);
  const initialCamera = cameraForFloor(frame, focusFloor);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) {
      return;
    }
    const handle = controlsRef.current;
    const actions: Record<string, () => boolean> = {
      q: () => adjustOrbit(handle, { theta: ROTATE_STEP_RADIANS }),
      e: () => adjustOrbit(handle, { theta: -ROTATE_STEP_RADIANS }),
      w: () => adjustOrbit(handle, { phi: -TILT_STEP_RADIANS }),
      s: () => adjustOrbit(handle, { phi: TILT_STEP_RADIANS }),
      "+": () => adjustOrbit(handle, { radiusFactor: 1 / ZOOM_STEP }),
      "=": () => adjustOrbit(handle, { radiusFactor: 1 / ZOOM_STEP }),
      "-": () => adjustOrbit(handle, { radiusFactor: ZOOM_STEP }),
      ArrowLeft: () => adjustOrbit(handle, { pan: new Vector3(-PAN_STEP_METERS, 0, 0) }),
      ArrowRight: () => adjustOrbit(handle, { pan: new Vector3(PAN_STEP_METERS, 0, 0) }),
      ArrowUp: () => adjustOrbit(handle, { pan: new Vector3(0, 0, PAN_STEP_METERS) }),
      ArrowDown: () => adjustOrbit(handle, { pan: new Vector3(0, 0, -PAN_STEP_METERS) }),
      "0": () => {
        setResetVersion((version) => version + 1);
        return true;
      },
    };
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  }

  const label = `3D view of ${building.name}, focused on ${focusFloor?.name ?? "the building"}`;

  return (
    <div
      role="region"
      aria-label={label}
      aria-describedby={hintId}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className={cn(
        "relative h-full w-full overflow-hidden rounded-lg border border-line-subtle bg-surface-base",
        className,
      )}
    >
      <p id={hintId} className="sr-only">
        Drag to rotate. Keys: Q and E rotate, W and S tilt, plus and minus zoom, arrow keys pan, 0
        resets the view. The instruction list describes the route in text.
      </p>
      {palette ? (
        <Canvas
          className="absolute inset-0 z-map"
          camera={{
            position: [...initialCamera.position],
            fov: DEFAULT_FOV_DEGREES,
            near: 0.1,
            far: frame.span * 10,
          }}
          dpr={[1, 2]}
        >
          <color attach="background" args={[palette.background]} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[frame.span, frame.span * 1.5, frame.span]} intensity={0.9} />
          {floors.map((floor) => {
            const isFocused = floor.id === selectedFloorId;
            return (
              <FloorModel
                key={floor.id}
                frame={frame}
                floor={floor}
                locations={locations.filter((l) => l.floorId === floor.id)}
                opacity={floorOpacity(floor.id, selectedFloorId)}
                palette={palette}
                selectedLocationId={isFocused ? selectedLocationId : null}
                onLocationSelect={onLocationSelect}
              />
            );
          })}
          {previousSegments.map((segment, index) => (
            <Tube
              key={`previous-${index}`}
              points={segment.points}
              colour={palette.accent}
              opacity={INACTIVE_ROUTE_OPACITY}
              radius={ROUTE_RADIUS_METERS * 0.8}
            />
          ))}
          {segments.map((segment, index) => (
            <Tube
              key={`${routeKey}-${index}`}
              points={segment.points}
              colour={palette.accent}
              opacity={isSegmentActive(segment, selectedFloorId) ? 1 : INACTIVE_ROUTE_OPACITY}
              reveal={reveals?.[index] ?? null}
            />
          ))}
          {blockedSegments.map(({ edge, points, centre, floorIds }) => {
            const opacity = floorIds.includes(selectedFloorId) ? 1 : INACTIVE_ROUTE_OPACITY;
            return (
              <group key={edge.id}>
                <Tube
                  points={points}
                  colour={palette.danger}
                  opacity={opacity}
                  radius={ROUTE_RADIUS_METERS * 0.8}
                />
                <Marker
                  key={pulseSet.has(edge.id) ? `pulse-${pulseEdgeIds.join("-")}` : "still"}
                  position={centre}
                  colour={palette.danger}
                  pulse={!reducedMotion && pulseSet.has(edge.id)}
                />
              </group>
            );
          })}
          {endpoints ? (
            <>
              <Marker position={endpoints.source} colour={palette.accentSecondary} />
              <Marker position={endpoints.destination} colour={palette.success} />
            </>
          ) : null}
          <CameraRig
            frame={frame}
            focusFloor={focusFloor}
            reducedMotion={reducedMotion}
            onControls={onControls}
            resetVersion={resetVersion}
            insetRight={fitInsets?.right ?? 0}
            insetBottom={fitInsets?.bottom ?? 0}
          />
          <FloorLabelProjector
            anchors={labelAnchors}
            labels={labelElements}
            insetRight={fitInsets?.right ?? 0}
            insetBottom={fitInsets?.bottom ?? 0}
          />
        </Canvas>
      ) : null}
      <ul className="pointer-events-none absolute inset-0 z-map-labels" aria-label="Floors">
        {[...floors].reverse().map((floor) => (
          <li
            key={floor.id}
            ref={(element) => {
              if (element) {
                labelElements.current.set(floor.id, element);
              } else {
                labelElements.current.delete(floor.id);
              }
            }}
            className="pointer-events-auto absolute top-0 left-0 invisible"
          >
            <button
              type="button"
              onClick={() => onFloorChange?.(floor.id)}
              aria-pressed={floor.id === selectedFloorId}
              aria-label={`Focus ${floor.name}${routeFloorIds.has(floor.id) ? ", on your route" : ""}`}
              className="flex items-center gap-2 rounded-sm"
            >
              <FloorBadge
                label={floor.shortLabel}
                current={floor.id === selectedFloorId}
                onRoute={routeFloorIds.has(floor.id)}
                hasBlockage={blockedSegments.some((b) => b.floorIds.includes(floor.id))}
              />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
