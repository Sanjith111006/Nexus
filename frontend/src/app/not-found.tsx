import type { Metadata } from "next";
import Link from "next/link";
import { MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/feedback/EmptyState";
import { PageShell } from "@/components/layout/PageShell";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Page not found" };

/** Any unknown URL (PRD §6 #8, DESIGN.md §12.8). */
export default function NotFound() {
  return (
    <PageShell width="landing">
      <EmptyState
        icon={MapPinOff}
        headingLevel={1}
        title="This page doesn't exist."
        description="The link may be old or mistyped."
        action={
          <Button asChild variant="primary">
            <Link href="/">Go to home</Link>
          </Button>
        }
      />
    </PageShell>
  );
}
