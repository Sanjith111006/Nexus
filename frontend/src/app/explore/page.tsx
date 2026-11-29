import type { Metadata } from "next";
import { Map as MapIcon } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { PageShell } from "@/components/layout/PageShell";

export const metadata: Metadata = { title: "Explore" };

/** `/explore` — placeholder until its phase lands (IMPLEMENTATION_PLAN.md). */
export default function ExplorePage() {
  return (
    <PageShell width="landing">
      <EmptyState
        icon={MapIcon}
        headingLevel={1}
        title="Exploring floors isn't available yet."
        description="Floor plans and the list of places will appear here."
      />
    </PageShell>
  );
}
