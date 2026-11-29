import type { Metadata } from "next";
import { Navigation } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { PageShell } from "@/components/layout/PageShell";

export const metadata: Metadata = { title: "Navigate" };

/** `/navigate` — placeholder until its phase lands (IMPLEMENTATION_PLAN.md). */
export default function NavigatePage() {
  return (
    <PageShell width="landing">
      <EmptyState
        icon={Navigation}
        headingLevel={1}
        title="Route planning isn't available yet."
        description="Choosing a start and destination will appear here once the navigation service is connected."
      />
    </PageShell>
  );
}
