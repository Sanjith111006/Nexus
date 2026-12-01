import { Suspense } from "react";
import type { Metadata } from "next";
import { MapStage } from "@/components/navigation/MapStage";
import { NavigateSessionProvider } from "@/state/NavigateSessionContext";
import { AlgorithmsView } from "./AlgorithmsView";

export const metadata: Metadata = { title: "Algorithms" };

/** `/algorithms` — Dijkstra vs A* (PRD §6.4). Shares From/To/preferences URL parameters with Navigate. */
export default function AlgorithmsPage() {
  return (
    <Suspense
      fallback={
        <div className="h-[calc(100dvh-var(--spacing-topbar))]">
          <MapStage status="loading" />
        </div>
      }
    >
      <NavigateSessionProvider>
        <AlgorithmsView />
      </NavigateSessionProvider>
    </Suspense>
  );
}
