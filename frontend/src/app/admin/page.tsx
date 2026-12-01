import { Suspense } from "react";
import type { Metadata } from "next";
import { SkeletonList } from "@/components/feedback/Skeleton";
import { PageShell } from "@/components/layout/PageShell";
import { AdminGate } from "./AdminGate";
import { AdminView } from "./AdminView";

export const metadata: Metadata = { title: "Admin" };

/** `/admin` — building data and closures (PRD §6.6, DESIGN.md §12.6). ADMIN role only. */
export default function AdminPage() {
  return (
    <PageShell width="content">
      <AdminGate>
        {/* useSearchParams needs a Suspense boundary for static rendering. */}
        <Suspense fallback={<SkeletonList label="Loading admin" rows={5} />}>
          <AdminView />
        </Suspense>
      </AdminGate>
    </PageShell>
  );
}
