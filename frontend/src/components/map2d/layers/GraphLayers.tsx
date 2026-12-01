import type { MapEdge, MapNode } from "@/lib/map/types";
import { midpoint } from "@/lib/map/geometry";
import { project, type ViewTransform } from "@/lib/map/viewTransform";
import { cn } from "@/lib/cn";

/** An edge with both ends on the current floor, already projected to screen space. */
export interface FloorEdge {
  readonly edge: MapEdge;
  readonly source: MapNode;
  readonly target: MapNode;
}

/** Cross-floor edges (stairs/elevators) have one end here; only that end is drawn. */
export interface CrossFloorEdge {
  readonly edge: MapEdge;
  readonly endOnFloor: MapNode;
}

const NODE_RADIUS_PIXELS = 4;
const SELECTED_NODE_RING_PIXELS = 6;
const BLOCKED_BADGE_RADIUS_PIXELS = 9;

/** Navigation edges and nodes for Admin preview and the Algorithms page (DESIGN.md §6.11). */
export function GraphLayer({
  floorEdges,
  nodes,
  transform,
  selectedNodeId,
  selectedEdgeId,
}: {
  readonly floorEdges: readonly FloorEdge[];
  readonly nodes: readonly MapNode[];
  readonly transform: ViewTransform;
  readonly selectedNodeId: number | null;
  readonly selectedEdgeId: number | null;
}) {
  return (
    <g aria-hidden="true" data-layer="graph">
      {floorEdges.map(({ edge, source, target }) => {
        const a = project(transform, source);
        const b = project(transform, target);
        const isSelected = edge.id === selectedEdgeId;
        return (
          <line
            key={edge.id}
            data-edge-id={edge.id}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke={isSelected ? "var(--color-accent)" : "var(--color-map-corridor)"}
            strokeWidth={isSelected ? 3 : 2}
            strokeLinecap="round"
          />
        );
      })}
      {nodes.map((node) => {
        const p = project(transform, node);
        const isSelected = node.id === selectedNodeId;
        return (
          <g key={node.id} data-node-id={node.id}>
            <circle cx={p.x} cy={p.y} r={NODE_RADIUS_PIXELS} fill="var(--color-map-node)" />
            {isSelected ? (
              <circle
                cx={p.x}
                cy={p.y}
                r={SELECTED_NODE_RING_PIXELS}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth={2}
              />
            ) : null}
          </g>
        );
      })}
    </g>
  );
}

function blockedLabel(edge: MapEdge): string {
  const name = edge.label ?? "Corridor";
  return edge.blockedReason ? `${name} blocked: ${edge.blockedReason}` : `${name} blocked`;
}

/**
 * Blocked edges: dashed danger line plus a ✕ badge at the midpoint carrying the reason as its
 * accessible name and tooltip (DESIGN.md §6.11). Badges in `pulseEdgeIds` pulse once (§9.6).
 */
export function BlockedEdgesLayer({
  floorEdges,
  crossFloorEdges,
  transform,
  pulseEdgeIds,
  animate,
}: {
  readonly floorEdges: readonly FloorEdge[];
  readonly crossFloorEdges: readonly CrossFloorEdge[];
  readonly transform: ViewTransform;
  readonly pulseEdgeIds: ReadonlySet<number>;
  readonly animate: boolean;
}) {
  const badges = [
    ...floorEdges.map(({ edge, source, target }) => ({ edge, at: midpoint(source, target) })),
    ...crossFloorEdges.map(({ edge, endOnFloor }) => ({ edge, at: endOnFloor })),
  ].filter(({ edge }) => edge.blocked);

  return (
    <g data-layer="blocked">
      {floorEdges
        .filter(({ edge }) => edge.blocked)
        .map(({ edge, source, target }) => {
          const a = project(transform, source);
          const b = project(transform, target);
          return (
            <line
              key={edge.id}
              aria-hidden="true"
              data-blocked-edge-id={edge.id}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="var(--color-danger)"
              strokeWidth={3}
              strokeDasharray="6 4"
              strokeLinecap="butt"
            />
          );
        })}
      {badges.map(({ edge, at }) => {
        const p = project(transform, at);
        const label = blockedLabel(edge);
        const r = BLOCKED_BADGE_RADIUS_PIXELS;
        return (
          <g
            key={`badge-${edge.id}`}
            role="img"
            aria-label={label}
            data-blocked-badge-for={edge.id}
            transform={`translate(${p.x} ${p.y})`}
          >
            <title>{label}</title>
            <g
              className={cn(
                "[transform-box:fill-box] origin-center",
                animate &&
                  pulseEdgeIds.has(edge.id) &&
                  "animate-blocked-pulse motion-reduce:animate-none",
              )}
            >
              <circle
                r={r}
                fill="var(--color-danger)"
                stroke="var(--color-surface-base)"
                strokeWidth={2}
              />
              <path
                d={`M ${-r / 3} ${-r / 3} L ${r / 3} ${r / 3} M ${r / 3} ${-r / 3} L ${-r / 3} ${r / 3}`}
                stroke="var(--color-fg-on-accent)"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </g>
          </g>
        );
      })}
    </g>
  );
}
