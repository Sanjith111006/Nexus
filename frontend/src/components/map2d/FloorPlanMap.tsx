"use client";

import { useMemo } from "react";
import { cn } from "@/lib/cn";
import type { MapEdge, MapFloor, MapLocation, MapNode, MapRoute } from "@/lib/map/types";

interface FloorPlanMapProps {
  readonly floor: MapFloor;
  readonly nodes: readonly MapNode[];
  readonly edges: readonly MapEdge[];
  readonly locations: readonly MapLocation[];
  readonly route?: MapRoute | null;
  readonly showGraph?: boolean;
  readonly onLocationSelect?: (locationId: number) => void;
  readonly className?: string;
}

/**
 * Accessible SVG floor renderer. Data loading, selected-floor state, and route computation stay
 * with the consuming page; this component only draws the supplied floor (ARCHITECTURE §4.5).
 */
export function FloorPlanMap({
  floor,
  nodes,
  edges,
  locations,
  route = null,
  showGraph = false,
  onLocationSelect,
  className,
}: FloorPlanMapProps) {
  const floorNodes = useMemo(() => nodes.filter((node) => node.floorId === floor.id), [floor.id, nodes]);
  const nodesById = useMemo(() => new Map(floorNodes.map((node) => [node.id, node])), [floorNodes]);
  const floorLocations = useMemo(() => locations.filter((location) => location.floorId === floor.id), [floor.id, locations]);
  const visibleEdges = useMemo(() => edges.flatMap((edge) => {
    const source = nodesById.get(edge.sourceNodeId);
    const target = nodesById.get(edge.targetNodeId);
    return source && target ? [{ edge, source, target }] : [];
  }), [edges, nodesById]);
  const routeEdgeIds = useMemo(() => new Set(route?.edgeIds ?? []), [route]);

  return (
    <svg
      viewBox={`0 0 ${floor.widthMeters} ${floor.depthMeters}`}
      role="img"
      aria-label={`Map of ${floor.name}`}
      className={cn("h-auto w-full rounded-lg border border-line-subtle bg-surface-base", className)}
    >
      <defs>
        <pattern id={`grid-${floor.id}`} width="1" height="1" patternUnits="userSpaceOnUse">
          <path d="M 1 0 L 0 0 0 1" fill="none" stroke="var(--color-map-grid)" strokeWidth="0.04" />
        </pattern>
        <filter id={`route-glow-${floor.id}`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="0.4" />
        </filter>
      </defs>
      <rect width={floor.widthMeters} height={floor.depthMeters} fill={`url(#grid-${floor.id})`} />
      <rect width={floor.widthMeters} height={floor.depthMeters} fill="var(--color-map-floor)" stroke="var(--color-map-wall)" strokeWidth="0.15" />

      {floorLocations.map((location) => (
        <g key={location.id}>
          <rect
            x={location.rect.x}
            y={location.rect.y}
            width={location.rect.width}
            height={location.rect.depth}
            fill="var(--color-map-room)"
            stroke="var(--color-map-wall)"
            strokeWidth="0.1"
            className={onLocationSelect ? "cursor-pointer hover:fill-map-room-hover" : undefined}
            role={onLocationSelect ? "button" : undefined}
            tabIndex={onLocationSelect ? 0 : undefined}
            aria-label={onLocationSelect ? `${location.name}${location.roomCode ? `, ${location.roomCode}` : ""}` : undefined}
            onClick={onLocationSelect ? () => onLocationSelect(location.id) : undefined}
            onKeyDown={onLocationSelect ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onLocationSelect(location.id);
              }
            } : undefined}
          />
          <text x={location.rect.x + location.rect.width / 2} y={location.rect.y + location.rect.depth / 2} textAnchor="middle" dominantBaseline="middle" fill="var(--color-fg-secondary)" className="font-mono text-data-sm">
            {location.roomCode ?? location.name}
          </text>
        </g>
      ))}

      {visibleEdges.map(({ edge, source, target }) => {
        const isRoute = routeEdgeIds.has(edge.id);
        return (
          <g key={edge.id}>
            {isRoute ? <line x1={source.x} y1={source.y} x2={target.x} y2={target.y} stroke="var(--color-accent)" strokeOpacity="0.35" strokeWidth="0.9" strokeLinecap="round" filter={`url(#route-glow-${floor.id})`} /> : null}
            {(showGraph || edge.blocked || isRoute) ? <line x1={source.x} y1={source.y} x2={target.x} y2={target.y} stroke={edge.blocked ? "var(--color-danger)" : isRoute ? "var(--color-accent)" : "var(--color-map-corridor)"} strokeWidth={isRoute ? "0.35" : "0.18"} strokeDasharray={edge.blocked ? "0.6 0.35" : undefined} strokeLinecap="round" /> : null}
            {edge.blocked ? <title>{edge.blockedReason ?? "Blocked corridor"}</title> : null}
          </g>
        );
      })}

      {showGraph ? floorNodes.map((node) => <circle key={node.id} cx={node.x} cy={node.y} r="0.22" fill="var(--color-map-node)" />) : null}
    </svg>
  );
}
