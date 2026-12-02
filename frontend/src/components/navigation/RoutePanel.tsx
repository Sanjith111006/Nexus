"use client";

import { RotateCw, Route as RouteIcon } from "lucide-react";
import { Banner } from "@/components/feedback/Banner";
import { EmptyState } from "@/components/feedback/EmptyState";
import { SkeletonList } from "@/components/feedback/Skeleton";
import { Button } from "@/components/ui/Button";
import type { RouteState } from "@/hooks/useRoute";
import type { ApiError } from "@/lib/api/errors";
import type { Edge, Floor, RouteResponse } from "@/lib/api/types";
import { InstructionList } from "./InstructionList";
import { RouteSummary } from "./RouteSummary";

/** PRD §10.3 copy. */
export const ROUTE_MESSAGES = {
  noRouteYet: "Choose a start and destination to get directions.",
  alreadyThere: "You're already there.",
  unreachable: "No route is available to this destination right now.",
  noAccessible: "No accessible route is available.",
  showWithStairs: "Show route with stairs",
  usesStairs: "This route uses stairs. It isn't wheelchair accessible.",
  failed: "Couldn't calculate a route.",
  rateLimited: "Too many route requests. Please wait a moment and try again.",
  invalidRequest:
    "These places can't be used for a route. Choose a different start or destination.",
  outOfDate: "Inputs changed — Get route to update.",
  reroutedBlocked: "Your route is now blocked and no alternative is available.",
  recalculationFailed:
    "Your route may be blocked, and we couldn't update it. Get route to try again.",
  livePaused: "Live updates paused — reconnecting… Your route may be out of date.",
} as const;

/** "Route updated — Corridor C is closed." (PRD §10.3). */
export function reroutedMessage(causeLabel: string | null): string {
  return `Route updated — ${causeLabel ?? "a corridor on your route"} is closed.`;
}

interface RoutePanelProps {
  readonly state: RouteState;
  readonly floors: readonly Floor[];
  readonly edges: readonly Edge[];
  readonly algorithmLabel: string;
  /** Inputs changed after this route was calculated (DESIGN.md DD4). */
  readonly outOfDate: boolean;
  readonly selectedStep: number | null;
  readonly onSelectStep: (index: number) => void;
  readonly onShowWithStairs: () => void;
  readonly onRetry: () => void;
  /** The real-time link is down while a route is shown (DESIGN.md §8.1). */
  readonly livePaused?: boolean;
}

function errorMessage(error: ApiError): string {
  if (error.code === "RATE_LIMITED") return ROUTE_MESSAGES.rateLimited;
  if (error.code === "INVALID_ROUTE_REQUEST") return ROUTE_MESSAGES.invalidRequest;
  if (error.isServerUnreachable) return error.message;
  return ROUTE_MESSAGES.failed;
}

/** "Closed: Corridor C, Stairwell B" — names the blocked edges that explain a no-route. */
export function blockedEdgeNames(edges: readonly Edge[], ids: readonly number[]): string[] {
  return ids.flatMap((id) => {
    const edge = edges.find((candidate) => candidate.id === id);
    return edge?.label ? [edge.label] : [];
  });
}

function FoundRoute({
  route,
  props,
  muted,
}: {
  readonly route: RouteResponse;
  readonly props: RoutePanelProps;
  readonly muted: boolean;
}) {
  const relaxed = props.state.status !== "idle" && props.state.meta.relaxed === true;
  const rerouted =
    props.state.status === "success" && props.state.liveUpdate?.kind === "REROUTED"
      ? props.state.liveUpdate
      : null;
  return (
    <div className="flex flex-col gap-4">
      <RouteSummary
        route={route}
        floors={props.floors}
        algorithmLabel={props.algorithmLabel}
        muted={muted}
        notice={
          rerouted ? (
            <Banner tone="warning" live="status">
              {reroutedMessage(rerouted.causeLabel)}
            </Banner>
          ) : props.livePaused ? (
            <Banner tone="warning">{ROUTE_MESSAGES.livePaused}</Banner>
          ) : relaxed ? (
            <Banner tone="warning">{ROUTE_MESSAGES.usesStairs}</Banner>
          ) : props.outOfDate ? (
            <Banner tone="info">{ROUTE_MESSAGES.outOfDate}</Banner>
          ) : null
        }
      />
      <section aria-label="Steps" className="flex flex-col gap-2">
        <h2 className="text-overline text-fg-secondary uppercase">Steps</h2>
        <InstructionList
          instructions={route.instructions}
          floors={props.floors}
          selectedIndex={props.selectedStep}
          onSelect={props.onSelectStep}
        />
      </section>
    </div>
  );
}

/** Right panel / bottom sheet content for Navigate (DESIGN.md §6.8, §6.9, §8.3). */
export function RoutePanel(props: RoutePanelProps) {
  const { state, edges, onRetry, onShowWithStairs } = props;

  switch (state.status) {
    case "idle":
      return (
        <EmptyState
          icon={RouteIcon}
          headingLevel={2}
          title="No route yet"
          description={ROUTE_MESSAGES.noRouteYet}
        />
      );

    case "loading":
      return state.previous ? (
        <FoundRoute route={state.previous} props={props} muted />
      ) : (
        <SkeletonList label="Calculating route" rows={4} />
      );

    case "error":
      return (
        <div className="flex flex-col gap-4">
          <Banner
            tone="danger"
            live="alert"
            action={
              <Button
                size="sm"
                variant="secondary"
                leadingIcon={<RotateCw className="size-icon-sm" />}
                onClick={onRetry}
              >
                Retry
              </Button>
            }
          >
            {errorMessage(state.error)}
          </Banner>
          {state.previous ? <FoundRoute route={state.previous} props={props} muted /> : null}
        </div>
      );

    case "success": {
      const { response } = state;
      if (state.liveUpdate?.kind === "NO_ROUTE") {
        // DESIGN.md §8.3 "Rerouted to no route": danger banner, old route kept inactive.
        return (
          <div className="flex flex-col gap-4">
            <Banner
              tone="danger"
              live="alert"
              action={
                <Button size="sm" variant="secondary" onClick={onRetry}>
                  Get route
                </Button>
              }
            >
              <p>
                {state.liveUpdate.reason === "RECALCULATION_FAILED"
                  ? ROUTE_MESSAGES.recalculationFailed
                  : ROUTE_MESSAGES.reroutedBlocked}
              </p>
              {state.liveUpdate.causeLabel ? (
                <p className="mt-1">Closed: {state.liveUpdate.causeLabel}.</p>
              ) : null}
            </Banner>
            <FoundRoute route={state.liveUpdate.previous} props={props} muted />
          </div>
        );
      }
      if (response.status === "NO_ROUTE") {
        if (response.reason === "NO_ACCESSIBLE_ROUTE") {
          // Warning, not danger: nothing is broken. The stairs route is only shown on request.
          return (
            <Banner
              tone="warning"
              live="alert"
              action={
                <Button size="sm" variant="secondary" onClick={onShowWithStairs}>
                  {ROUTE_MESSAGES.showWithStairs}
                </Button>
              }
            >
              {ROUTE_MESSAGES.noAccessible}
            </Banner>
          );
        }
        const closed = blockedEdgeNames(edges, response.blockedEdgeIds);
        return (
          <Banner tone="danger" live="alert">
            <p>{ROUTE_MESSAGES.unreachable}</p>
            {closed.length > 0 ? <p className="mt-1">Closed: {closed.join(", ")}.</p> : null}
          </Banner>
        );
      }
      if (response.alreadyAtDestination) {
        return (
          <Banner tone="info" live="status">
            {ROUTE_MESSAGES.alreadyThere}
          </Banner>
        );
      }
      return <FoundRoute route={response} props={props} muted={props.outOfDate} />;
    }
  }
}
