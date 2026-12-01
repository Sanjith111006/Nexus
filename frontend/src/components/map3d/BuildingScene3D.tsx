"use client";

import { Component, lazy, Suspense, useSyncExternalStore, type ReactNode } from "react";
import { Skeleton } from "@/components/feedback/Skeleton";
import { isWebGLAvailable } from "@/lib/map/webgl";
import type { BuildingSceneProps } from "./BuildingScene";

export type SceneFallbackReason = "webgl-unavailable" | "render-failed";

export interface BuildingScene3DProps extends BuildingSceneProps {
  /** What to show instead — normally the 2D `FloorPlanMap` (PRD NFR-REL-04). */
  readonly fallback: ReactNode;
  /** Lets the page show the "3D view unavailable" notice and switch the toggle back to 2D. */
  readonly onFallback?: (reason: SceneFallbackReason) => void;
}

// Three.js is only downloaded when the 3D view is first shown (ARCHITECTURE.md §3.2).
const LazyBuildingScene = lazy(() =>
  import("./BuildingScene").then((module) => ({ default: module.BuildingScene })),
);

const noSubscription = () => () => undefined;

interface BoundaryProps {
  readonly fallback: ReactNode;
  readonly onError?: ((reason: SceneFallbackReason) => void) | undefined;
  readonly children: ReactNode;
}

/** The error boundary around the 3D map that falls back to 2D (AGENTS.md §8). */
class SceneErrorBoundary extends Component<BoundaryProps, { readonly failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(): void {
    this.props.onError?.("render-failed");
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/**
 * Entry point for the 3D view: checks WebGL, lazy-loads `BuildingScene` and falls back to the
 * supplied 2D map if WebGL is missing or the scene throws.
 */
export function BuildingScene3D({ fallback, onFallback, ...sceneProps }: BuildingScene3DProps) {
  const webgl = useSyncExternalStore(noSubscription, isWebGLAvailable, () => false);

  if (!webgl) {
    return <WebGLUnavailable fallback={fallback} onFallback={onFallback} />;
  }

  return (
    <SceneErrorBoundary fallback={fallback} onError={onFallback}>
      <Suspense
        fallback={
          <div role="status" aria-label="Loading 3D view" className="size-full">
            <Skeleton className="size-full rounded-lg" />
          </div>
        }
      >
        <LazyBuildingScene {...sceneProps} />
      </Suspense>
    </SceneErrorBoundary>
  );
}

class WebGLUnavailable extends Component<{
  readonly fallback: ReactNode;
  readonly onFallback?: ((reason: SceneFallbackReason) => void) | undefined;
}> {
  override componentDidMount(): void {
    this.props.onFallback?.("webgl-unavailable");
  }

  override render(): ReactNode {
    return this.props.fallback;
  }
}
