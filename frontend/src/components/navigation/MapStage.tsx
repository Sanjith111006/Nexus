"use client";

import type { ReactNode } from "react";
import { MapPinOff, RotateCw } from "lucide-react";
import { Banner } from "@/components/feedback/Banner";
import { EmptyState } from "@/components/feedback/EmptyState";
import { Button } from "@/components/ui/Button";
import { Spinner } from "@/components/ui/Spinner";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Tooltip } from "@/components/ui/Tooltip";
import { useDeferredLoading } from "@/hooks/useDeferredLoading";
import type { MapView } from "@/state/navigateParams";

/** Shared map-area states for Navigate, Explore and Algorithms (DESIGN.md §8.1 "Map"). */
export type MapStageStatus = "loading" | "error" | "ready";

interface MapStageProps {
  readonly status: MapStageStatus;
  readonly errorMessage?: string;
  readonly onRetry?: () => void;
  /** True when the selected floor has no locations or nodes yet. */
  readonly emptyFloor?: boolean;
  readonly children?: ReactNode;
}

export const MAP_MESSAGES = {
  loading: "Loading map…",
  failed: "Couldn't load the building map.",
  emptyFloor: "This floor has no map data yet.",
} as const;

function PlanGrid() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 bg-[linear-gradient(var(--color-map-grid)_1px,transparent_1px),linear-gradient(90deg,var(--color-map-grid)_1px,transparent_1px)] bg-size-[var(--spacing-6)_var(--spacing-6)]"
    />
  );
}

export function MapStage({
  status,
  errorMessage,
  onRetry,
  emptyFloor = false,
  children,
}: MapStageProps) {
  // DESIGN.md §8.2: the spinner appears only if loading takes over 300 ms; the grid shows at once.
  const showSpinner = useDeferredLoading(status === "loading");
  if (status === "loading") {
    return (
      <div
        role="status"
        aria-label={MAP_MESSAGES.loading}
        className="relative flex size-full items-center justify-center"
      >
        <PlanGrid />
        {showSpinner ? (
          <div className="relative flex flex-col items-center gap-2 text-fg-secondary">
            <Spinner size="xl" />
            <span className="text-caption">{MAP_MESSAGES.loading}</span>
          </div>
        ) : null}
      </div>
    );
  }
  if (status === "error") {
    return (
      <div className="relative size-full">
        <PlanGrid />
        <div className="absolute inset-x-0 top-0 p-4">
          <Banner
            tone="danger"
            live="alert"
            action={
              onRetry ? (
                <Button
                  size="sm"
                  variant="secondary"
                  leadingIcon={<RotateCw className="size-icon-sm" />}
                  onClick={onRetry}
                >
                  Retry
                </Button>
              ) : undefined
            }
          >
            {errorMessage ?? MAP_MESSAGES.failed}
          </Banner>
        </div>
      </div>
    );
  }
  return (
    <div className="relative size-full">
      {children}
      {emptyFloor ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="pointer-events-auto rounded-lg surface-map-overlay">
            <EmptyState icon={MapPinOff} headingLevel={2} title={MAP_MESSAGES.emptyFloor} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export const WEBGL_UNAVAILABLE_HINT = "3D needs WebGL, which isn't available on this device";

/** 2D/3D toggle (DESIGN.md §6.10); 3D is disabled with an explanation without WebGL (§8.3). */
export function MapViewToggle({
  view,
  onChange,
  webglAvailable,
}: {
  readonly view: MapView;
  readonly onChange: (view: MapView) => void;
  readonly webglAvailable: boolean;
}) {
  const control = (
    <div className="rounded-md surface-map-overlay">
      <SegmentedControl
        label="Map view"
        size="sm"
        value={view}
        onValueChange={onChange}
        options={[
          { value: "2d", label: "2D" },
          { value: "3d", label: "3D", disabled: !webglAvailable },
        ]}
      />
      {webglAvailable ? null : <span className="sr-only">{WEBGL_UNAVAILABLE_HINT}</span>}
    </div>
  );
  return webglAvailable ? control : <Tooltip content={WEBGL_UNAVAILABLE_HINT}>{control}</Tooltip>;
}
