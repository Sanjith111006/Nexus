import {
  createAdmin,
  updateAdmin,
  type AdminEntity,
  type AdminInput,
  type AdminResource,
} from "@/lib/api/admin";
import type {
  AdminEdge,
  AdminFloor,
  AdminNode,
  EdgeType,
  LocationType,
  NodeType,
} from "@/lib/api/types";
import { LOCATION_TYPE_LABEL } from "@/components/navigation/LocationTypeIcon";
import type { EntityOption } from "./EntityCombobox";
import {
  boolValue,
  optionalText,
  parseNumber,
  requiredNumber,
  stringValue,
  type FieldConfig,
  type FormValues,
} from "./entityForm";

/** What the forms need to know about the selected building. */
export interface AdminContext {
  readonly buildingId: number;
  readonly floors: readonly AdminFloor[];
  readonly nodes: readonly AdminNode[];
}

export interface AdminEntityDefinition<R extends AdminResource> {
  readonly resource: R;
  /** Lower-case singular, e.g. "floor". */
  readonly singular: string;
  readonly displayName: (entity: AdminEntity<R>, context: AdminContext) => string;
  readonly fields: (context: AdminContext) => readonly FieldConfig[];
  readonly toValues: (entity: AdminEntity<R> | null, context: AdminContext) => FormValues;
  readonly toInput: (values: FormValues, context: AdminContext) => AdminInput<R>;
  readonly deriveValues?: (changed: string, values: FormValues) => FormValues;
  readonly serverFieldAliases?: Readonly<Record<string, string>>;
}

/** Create or update through the shared admin client (API.md §2.4 `version` on PUT). */
export function saveEntity<R extends AdminResource>(
  definition: AdminEntityDefinition<R>,
  entity: AdminEntity<R> | null,
  values: FormValues,
  context: AdminContext,
): Promise<AdminEntity<R>> {
  const input = definition.toInput(values, context);
  return entity
    ? updateAdmin(definition.resource, entity.id, input, entity.version)
    : createAdmin(definition.resource, input);
}

/* ------------------------------------------- Options ------------------------------------------ */

export function floorOptions(floors: readonly AdminFloor[]): readonly EntityOption[] {
  return [...floors]
    .sort((a, b) => b.level - a.level)
    .map((floor) => ({
      id: floor.id,
      primary: floor.shortLabel,
      secondary: floor.name,
      floorLabel: floor.shortLabel,
    }));
}

export function nodeOptions(
  nodes: readonly AdminNode[],
  floors: readonly AdminFloor[],
  floorId: number | null = null,
): readonly EntityOption[] {
  const labels = new Map(floors.map((floor) => [floor.id, floor.shortLabel]));
  return nodes
    .filter((node) => floorId === null || node.floorId === floorId)
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((node) => ({
      id: node.id,
      primary: node.code,
      secondary: node.name,
      floorLabel: labels.get(node.floorId) ?? null,
    }));
}

/** "Corridor C", else "G_J1 → G_J2" (DESIGN.md §11.3: the same name everywhere). */
export function edgeDisplayName(
  edge: Pick<AdminEdge, "label" | "sourceNodeId" | "targetNodeId">,
  nodes: readonly AdminNode[],
): string {
  if (edge.label) return edge.label;
  const code = (id: number) => nodes.find((node) => node.id === id)?.code ?? `#${id}`;
  return `${code(edge.sourceNodeId)} → ${code(edge.targetNodeId)}`;
}

function fromId(values: FormValues, name: string): number {
  return Number(stringValue(values, name));
}

function str(value: number | string | null | undefined): string {
  return value === null || value === undefined ? "" : String(value);
}

const TWO_DECIMALS = 2;
const MAX_METERS = 999999.99;

/* ------------------------------------------ Buildings ----------------------------------------- */

export const BUILDING_DEFINITION: AdminEntityDefinition<"buildings"> = {
  resource: "buildings",
  singular: "building",
  displayName: (building) => building.name,
  fields: () => [
    { kind: "text", name: "name", label: "Name", maxLength: 120, placeholder: "e.g. Main Block" },
    { kind: "text", name: "address", label: "Address", maxLength: 250, optional: true },
    { kind: "textarea", name: "description", label: "Description", maxLength: 500, optional: true },
  ],
  toValues: (building) => ({
    name: building?.name ?? "",
    address: building?.address ?? "",
    description: building?.description ?? "",
  }),
  toInput: (values) => ({
    name: stringValue(values, "name").trim(),
    address: optionalText(values, "address"),
    description: optionalText(values, "description"),
  }),
};

/* -------------------------------------------- Floors ------------------------------------------ */

/** API.md F2: elevation defaults to `level × 4` when left blank. */
export const DEFAULT_FLOOR_HEIGHT_METERS = 4;

export const FLOOR_DEFINITION: AdminEntityDefinition<"floors"> = {
  resource: "floors",
  singular: "floor",
  displayName: (floor) => `${floor.shortLabel} — ${floor.name}`,
  fields: () => [
    {
      kind: "number",
      name: "level",
      label: "Level",
      integer: true,
      min: -10,
      max: 200,
      half: true,
      hint: "0 is the ground floor; basements are negative.",
    },
    {
      kind: "text",
      name: "shortLabel",
      label: "Badge label",
      maxLength: 3,
      uppercase: true,
      half: true,
      hint: "Shown in floor badges, e.g. G, 1, B1.",
      pattern: { regex: /^[A-Z0-9]{1,3}$/, message: "Use 1–3 capital letters or digits." },
    },
    { kind: "text", name: "name", label: "Name", maxLength: 60, placeholder: "e.g. Labs" },
    {
      kind: "number",
      name: "elevationMeters",
      label: "Elevation",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0,
      max: MAX_METERS,
      optional: true,
      hint: (values) => {
        const level = parseNumber(stringValue(values, "level"));
        return level === null
          ? "Leave blank to use level × 4 m."
          : `Leave blank to use ${level * DEFAULT_FLOOR_HEIGHT_METERS} m.`;
      },
    },
    {
      kind: "number",
      name: "widthMeters",
      label: "Width",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0.01,
      max: MAX_METERS,
      half: true,
    },
    {
      kind: "number",
      name: "depthMeters",
      label: "Depth",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0.01,
      max: MAX_METERS,
      half: true,
    },
  ],
  toValues: (floor) => ({
    level: str(floor?.level),
    shortLabel: floor?.shortLabel ?? "",
    name: floor?.name ?? "",
    elevationMeters: str(floor?.elevationMeters),
    widthMeters: str(floor?.widthMeters),
    depthMeters: str(floor?.depthMeters),
  }),
  toInput: (values, context) => ({
    buildingId: context.buildingId,
    level: requiredNumber(values, "level"),
    name: stringValue(values, "name").trim(),
    shortLabel: stringValue(values, "shortLabel").trim(),
    elevationMeters: parseNumber(stringValue(values, "elevationMeters")),
    widthMeters: requiredNumber(values, "widthMeters"),
    depthMeters: requiredNumber(values, "depthMeters"),
  }),
};

/* ------------------------------------------ Locations ----------------------------------------- */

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

export const LOCATION_DEFINITION: AdminEntityDefinition<"locations"> = {
  resource: "locations",
  singular: "location",
  displayName: (location) =>
    location.roomCode ? `${location.name} (${location.roomCode})` : location.name,
  fields: (context) => [
    {
      kind: "text",
      name: "name",
      label: "Name",
      maxLength: 120,
      placeholder: "e.g. Computer Networks Lab",
    },
    {
      kind: "text",
      name: "roomCode",
      label: "Room code",
      maxLength: 20,
      optional: true,
      half: true,
      placeholder: "e.g. 201",
    },
    {
      kind: "select",
      name: "type",
      label: "Type",
      half: true,
      options: LOCATION_TYPES.map((type) => ({ value: type, label: LOCATION_TYPE_LABEL[type] })),
    },
    {
      kind: "reference",
      name: "floorId",
      label: "Floor",
      options: floorOptions(context.floors),
      placeholder: "Search floors",
    },
    {
      kind: "reference",
      name: "nodeId",
      label: "Navigation node",
      hint: "The point routes arrive at, on the same floor.",
      placeholder: "Search node codes",
      options: (values) => {
        const floorId = stringValue(values, "floorId");
        return nodeOptions(context.nodes, context.floors, floorId ? Number(floorId) : null);
      },
      disabledReason: (values) => (stringValue(values, "floorId") ? null : "Choose a floor first."),
    },
    {
      kind: "number",
      name: "rectX",
      label: "X",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0,
      half: true,
    },
    {
      kind: "number",
      name: "rectY",
      label: "Y",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0,
      half: true,
    },
    {
      kind: "number",
      name: "rectWidth",
      label: "Width",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0.01,
      half: true,
    },
    {
      kind: "number",
      name: "rectDepth",
      label: "Depth",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0.01,
      half: true,
    },
    { kind: "textarea", name: "description", label: "Description", maxLength: 500, optional: true },
  ],
  toValues: (location) => ({
    name: location?.name ?? "",
    roomCode: location?.roomCode ?? "",
    type: location?.type ?? "ROOM",
    floorId: str(location?.floorId),
    nodeId: str(location?.nodeId),
    rectX: str(location?.rect.x),
    rectY: str(location?.rect.y),
    rectWidth: str(location?.rect.width),
    rectDepth: str(location?.rect.depth),
    description: location?.description ?? "",
  }),
  toInput: (values) => ({
    floorId: fromId(values, "floorId"),
    nodeId: fromId(values, "nodeId"),
    name: stringValue(values, "name").trim(),
    roomCode: optionalText(values, "roomCode"),
    type: stringValue(values, "type") as LocationType,
    description: optionalText(values, "description"),
    rect: {
      x: requiredNumber(values, "rectX"),
      y: requiredNumber(values, "rectY"),
      width: requiredNumber(values, "rectWidth"),
      depth: requiredNumber(values, "rectDepth"),
    },
  }),
  // A node belongs to one floor: changing floor clears the node.
  deriveValues: (changed, values) => (changed === "floorId" ? { ...values, nodeId: "" } : values),
  serverFieldAliases: {
    "rect.x": "rectX",
    "rect.y": "rectY",
    "rect.width": "rectWidth",
    "rect.depth": "rectDepth",
    rect: "rectX",
  },
};

/* -------------------------------------------- Nodes ------------------------------------------- */

export const NODE_TYPES: readonly NodeType[] = [
  "ENTRANCE",
  "JUNCTION",
  "CORRIDOR",
  "ROOM_DOOR",
  "STAIRS",
  "ELEVATOR",
];

export const NODE_TYPE_LABEL: Record<NodeType, string> = {
  ENTRANCE: "Entrance",
  JUNCTION: "Junction",
  CORRIDOR: "Corridor",
  ROOM_DOOR: "Room door",
  STAIRS: "Stairs",
  ELEVATOR: "Elevator",
};

export const NODE_DEFINITION: AdminEntityDefinition<"nodes"> = {
  resource: "nodes",
  singular: "node",
  displayName: (node) => (node.name ? `${node.code} (${node.name})` : node.code),
  fields: (context) => [
    {
      kind: "text",
      name: "code",
      label: "Code",
      maxLength: 40,
      uppercase: true,
      half: true,
      placeholder: "e.g. G_J1",
      pattern: {
        regex: /^[A-Z0-9_]{2,40}$/,
        message: "Use 2–40 capital letters, digits or underscores.",
      },
    },
    {
      kind: "select",
      name: "type",
      label: "Type",
      half: true,
      options: NODE_TYPES.map((type) => ({ value: type, label: NODE_TYPE_LABEL[type] })),
    },
    {
      kind: "text",
      name: "name",
      label: "Name",
      maxLength: 120,
      optional: true,
      placeholder: "e.g. Main Entrance",
    },
    {
      kind: "reference",
      name: "floorId",
      label: "Floor",
      options: floorOptions(context.floors),
      placeholder: "Search floors",
    },
    {
      kind: "number",
      name: "x",
      label: "X",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0,
      half: true,
      validate: (value, values) => withinFloor(value, values, context, "widthMeters"),
    },
    {
      kind: "number",
      name: "y",
      label: "Y",
      suffix: "m",
      decimals: TWO_DECIMALS,
      min: 0,
      half: true,
      validate: (value, values) => withinFloor(value, values, context, "depthMeters"),
    },
    {
      kind: "switch",
      name: "selectable",
      label: "Can be a route start or destination",
      hint: "On for entrances and other places people search for.",
    },
  ],
  toValues: (node) => ({
    code: node?.code ?? "",
    type: node?.type ?? "JUNCTION",
    name: node?.name ?? "",
    floorId: str(node?.floorId),
    x: str(node?.x),
    y: str(node?.y),
    selectable: node?.selectable ?? false,
  }),
  toInput: (values) => ({
    floorId: fromId(values, "floorId"),
    code: stringValue(values, "code").trim(),
    name: optionalText(values, "name"),
    type: stringValue(values, "type") as NodeType,
    x: requiredNumber(values, "x"),
    y: requiredNumber(values, "y"),
    selectable: boolValue(values, "selectable"),
  }),
  // API.md G2: entrances are selectable by default.
  deriveValues: (changed, values) =>
    changed === "type" && stringValue(values, "type") === "ENTRANCE"
      ? { ...values, selectable: true }
      : values,
};

function withinFloor(
  value: number,
  values: FormValues,
  context: AdminContext,
  dimension: "widthMeters" | "depthMeters",
): string | null {
  const floor = context.floors.find((candidate) => candidate.id === fromId(values, "floorId"));
  if (!floor) return null;
  return value > floor[dimension]
    ? `Must be inside the floor (at most ${floor[dimension]} m).`
    : null;
}

/* -------------------------------------------- Edges ------------------------------------------- */

export const EDGE_TYPE_OPTIONS: readonly { value: EdgeType; label: string }[] = [
  { value: "CORRIDOR", label: "Corridor" },
  { value: "DOOR", label: "Door" },
  { value: "STAIRS", label: "Stairs" },
  { value: "ELEVATOR", label: "Elevator" },
];

export const STAIRS_NOT_ACCESSIBLE = "Stairs are never wheelchair accessible.";

/**
 * Straight-line 3D distance between two nodes (PRD §8.1): edge distances may not be shorter,
 * or A* would stop being correct. Rounded up to the 2 decimals the API accepts.
 */
export function straightLineMinimum(
  sourceId: number,
  targetId: number,
  context: Pick<AdminContext, "nodes" | "floors">,
): number | null {
  const source = context.nodes.find((node) => node.id === sourceId);
  const target = context.nodes.find((node) => node.id === targetId);
  if (!source || !target) return null;
  const elevation = (floorId: number) =>
    context.floors.find((floor) => floor.id === floorId)?.elevationMeters ?? 0;
  const dz = elevation(source.floorId) - elevation(target.floorId);
  const distance = Math.hypot(source.x - target.x, source.y - target.y, dz);
  return Math.ceil(distance * 100) / 100;
}

export const EDGE_DEFINITION: AdminEntityDefinition<"edges"> = {
  resource: "edges",
  singular: "edge",
  displayName: (edge, context) => edgeDisplayName(edge, context.nodes),
  fields: (context) => {
    const minimum = (values: FormValues) =>
      stringValue(values, "sourceNodeId") && stringValue(values, "targetNodeId")
        ? straightLineMinimum(
            fromId(values, "sourceNodeId"),
            fromId(values, "targetNodeId"),
            context,
          )
        : null;
    return [
      {
        kind: "reference",
        name: "sourceNodeId",
        label: "From node",
        options: nodeOptions(context.nodes, context.floors),
        placeholder: "Search node codes",
      },
      {
        kind: "reference",
        name: "targetNodeId",
        label: "To node",
        options: nodeOptions(context.nodes, context.floors),
        placeholder: "Search node codes",
      },
      { kind: "segmented", name: "type", label: "Type", options: EDGE_TYPE_OPTIONS },
      {
        kind: "text",
        name: "label",
        label: "Label",
        maxLength: 80,
        optional: true,
        placeholder: "e.g. Corridor C",
        hint: "People see this name in reroute messages.",
      },
      {
        kind: "number",
        name: "distanceMeters",
        label: "Distance",
        suffix: "m",
        decimals: TWO_DECIMALS,
        min: 0.01,
        max: MAX_METERS,
        hint: (values) => {
          const min = minimum(values);
          return min === null ? null : `Minimum ${min.toFixed(2)} m`;
        },
        validate: (value, values) => {
          const min = minimum(values);
          return min !== null && value < min
            ? `Must be at least ${min.toFixed(2)} m (straight-line distance).`
            : null;
        },
      },
      {
        kind: "segmented",
        name: "direction",
        label: "Direction",
        options: [
          { value: "TWO_WAY", label: "Two-way" },
          { value: "ONE_WAY", label: "One-way →" },
        ],
      },
      {
        kind: "switch",
        name: "accessible",
        label: "Wheelchair accessible",
        disabledReason: (values) =>
          stringValue(values, "type") === "STAIRS" ? STAIRS_NOT_ACCESSIBLE : null,
      },
    ];
  },
  toValues: (edge) => ({
    sourceNodeId: str(edge?.sourceNodeId),
    targetNodeId: str(edge?.targetNodeId),
    type: edge?.type ?? "CORRIDOR",
    label: edge?.label ?? "",
    distanceMeters: str(edge?.distanceMeters),
    direction: edge && !edge.bidirectional ? "ONE_WAY" : "TWO_WAY",
    accessible: edge?.accessible ?? true,
  }),
  toInput: (values) => ({
    sourceNodeId: fromId(values, "sourceNodeId"),
    targetNodeId: fromId(values, "targetNodeId"),
    type: stringValue(values, "type") as EdgeType,
    label: optionalText(values, "label"),
    distanceMeters: requiredNumber(values, "distanceMeters"),
    bidirectional: stringValue(values, "direction") !== "ONE_WAY",
    accessible: stringValue(values, "type") === "STAIRS" ? false : boolValue(values, "accessible"),
  }),
  // DESIGN.md §7.2: Stairs forces Accessible off.
  deriveValues: (changed, values) =>
    changed === "type" && stringValue(values, "type") === "STAIRS"
      ? { ...values, accessible: false }
      : values,
  serverFieldAliases: { bidirectional: "direction" },
};
