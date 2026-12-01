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
import { CurvePath, LineCurve3, MathUtils, Spherical, Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/cn";
import { indexById, midpoint } from "@/lib/map/geometry";
import {
  cameraForFloor,
  floorOpacity,
  floorSlabBox,
  isSegmentActive,
  nodePosition,
  roomBox,
  routeSegments3D,
  sceneFrame,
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
  readonly selectedLocationId?: number | null;
  readonly onLocationSelect?: (locationId: number) => void;
  readonly onFloorChange?: (floorId: number) => void;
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
const ROUTE_RADIUS_METERS = 0.18;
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
}: {
  readonly frame: SceneFrame;
  readonly focusFloor: MapFloor | null;
  readonly reducedMotion: boolean;
  /** Receives the controls for keyboard handling outside the canvas (stable callback). */
  readonly onControls: (controls: OrbitControls | null) => void;
  readonly resetVersion: number;
}) {
  const { camera, gl } = useThree();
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

  useEffect(() => {
    const view = cameraForFloor(frame, focusFloor);
    goal.current = { target: toVector(view.target), position: toVector(view.position) };
  }, [frame, focusFloor, resetVersion]);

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
}: {
  readonly anchors: ReadonlyMap<number, Vector3>;
  readonly labels: RefObject<Map<number, HTMLElement>>;
}) {
  const { camera, size } = useThree();
  const scratch = useMemo(() => new Vector3(), []);
  useFrame(() => {
    for (const [floorId, anchor] of anchors) {
      const element = labels.current.get(floorId);
      if (!element) {
        continue;
      }
      scratch.copy(anchor).project(camera);
      const x = ((scratch.x + 1) / 2) * size.width;
      const y = ((1 - scratch.y) / 2) * size.height;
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
}: {
  readonly points: readonly Vec3[];
  readonly colour: string;
  readonly opacity: number;
  readonly radius?: number;
}) {
  const curve = useMemo(() => polylineCurve(points), [points]);
  const segments = Math.max(8, (points.length - 1) * 8);
  return (
    <mesh>
      <tubeGeometry args={[curve, segments, radius, 8, false]} />
      <meshBasicMaterial color={colour} transparent={opacity < 1} opacity={opacity} />
    </mesh>
  );
}

function Marker({ position, colour }: { readonly position: Vec3 | null; readonly colour: string }) {
  if (position === null) {
    return null;
  }
  return (
    <mesh position={[position[0], position[1] + MARKER_RADIUS_METERS, position[2]]}>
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
  selectedLocationId = null,
  onLocationSelect,
  onFloorChange,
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
            fov: 45,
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
          {segments.map((segment, index) => (
            <Tube
              key={index}
              points={segment.points}
              colour={palette.accent}
              opacity={isSegmentActive(segment, selectedFloorId) ? 1 : 0.35}
            />
          ))}
          {blockedSegments.map(({ edge, points, centre, floorIds }) => {
            const opacity = floorIds.includes(selectedFloorId) ? 1 : 0.35;
            return (
              <group key={edge.id}>
                <Tube
                  points={points}
                  colour={palette.danger}
                  opacity={opacity}
                  radius={ROUTE_RADIUS_METERS * 0.8}
                />
                <Marker position={centre} colour={palette.danger} />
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
          />
          <FloorLabelProjector anchors={labelAnchors} labels={labelElements} />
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
