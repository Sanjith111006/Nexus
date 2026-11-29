import type { Metadata } from "next";
import { Wrench } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { PageShell } from "@/components/layout/PageShell";
import { AdminGate } from "./AdminGate";

export const metadata: Metadata = { title: "Admin" };

/** `/admin` — role-gated shell. Tabs and tables arrive with Phase 15 (T15.1–T15.6). */
export default function AdminPage() {
  return (
    <PageShell width="content">
      <AdminGate>
        <div className="flex flex-col gap-8">
          <h1 className="text-h1-mobile text-fg-primary md:text-h1">Admin</h1>
          <EmptyState
            icon={Wrench}
            title="Admin tools aren't available yet."
            description="Building, floor, graph and closure management will appear here."
          />
        </div>
      </AdminGate>
    </PageShell>
  );
}
