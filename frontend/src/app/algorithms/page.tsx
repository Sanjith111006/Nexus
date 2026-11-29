import type { Metadata } from "next";
import { Network } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { PageShell } from "@/components/layout/PageShell";

export const metadata: Metadata = { title: "Algorithms" };

/** `/algorithms` — placeholder until its phase lands (IMPLEMENTATION_PLAN.md). */
export default function AlgorithmsPage() {
  return (
    <PageShell width="landing">
      <EmptyState
        icon={Network}
        headingLevel={1}
        title="The algorithm comparison isn't available yet."
        description="You'll be able to compare Dijkstra and A* on the same route here."
      />
    </PageShell>
  );
}
