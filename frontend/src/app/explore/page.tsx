import { Suspense } from "react";
import type { Metadata } from "next";
import { MapStage } from "@/components/navigation/MapStage";
import { ExploreView } from "./ExploreView";

export const metadata: Metadata = { title: "Explore" };

/** `/explore` — browse floors and places (PRD §6.3). URL parameters are read on the client. */
export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="h-[calc(100dvh-var(--spacing-topbar))]">
          <MapStage status="loading" />
        </div>
      }
    >
      <ExploreView />
    </Suspense>
  );
}
