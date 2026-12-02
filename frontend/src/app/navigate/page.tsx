import { Suspense } from "react";
import type { Metadata } from "next";
import { MapStage } from "@/components/navigation/MapStage";
import { NavigateSessionProvider } from "@/state/NavigateSessionContext";
import { NavigateView } from "./NavigateView";

export const metadata: Metadata = { title: "Navigate" };

/** `/navigate` — route planner (PRD §6.2). URL parameters are read on the client. */
export default function NavigatePage() {
  return (
    <Suspense
      fallback={
        <div className="h-[calc(100dvh-var(--spacing-topbar))]">
          <MapStage status="loading" />
        </div>
      }
    >
      <NavigateSessionProvider>
        <NavigateView />
      </NavigateSessionProvider>
    </Suspense>
  );
}
