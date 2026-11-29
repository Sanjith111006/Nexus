/** Rendering model derived from the approved map payload; it contains no fetching behaviour. */
export interface MapFloor {
  readonly id: number;
  readonly name: string;
  readonly shortLabel: string;
  readonly widthMeters: number;
  readonly depthMeters: number;
}

export interface MapNode {
  readonly id: number;
  readonly floorId: number;
  readonly x: number;
  readonly y: number;
  readonly type: "ENTRANCE" | "JUNCTION" | "CORRIDOR" | "ROOM_DOOR" | "STAIRS" | "ELEVATOR";
}

export interface MapEdge {
  readonly id: number;
  readonly sourceNodeId: number;
  readonly targetNodeId: number;
  readonly type: "CORRIDOR" | "DOOR" | "STAIRS" | "ELEVATOR";
  readonly blocked: boolean;
  readonly blockedReason: string | null;
}

export interface MapLocation {
  readonly id: number;
  readonly floorId: number;
  readonly nodeId: number;
  readonly name: string;
  readonly roomCode: string | null;
  readonly rect: { readonly x: number; readonly y: number; readonly width: number; readonly depth: number };
}

export interface MapRoute {
  readonly nodeIds: readonly number[];
  readonly edgeIds: readonly number[];
  readonly sourceNodeId: number;
  readonly destinationNodeId: number;
}
