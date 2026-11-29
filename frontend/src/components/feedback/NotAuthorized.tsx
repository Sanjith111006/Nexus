import Link from "next/link";
import { ShieldX } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "./EmptyState";

/** Signed-in user without the required role (PRD §10.1 "Not authorized"). */
export function NotAuthorized() {
  return (
    <EmptyState
      icon={ShieldX}
      headingLevel={1}
      title="You don't have access to this page."
      description="This area is for NEXUS administrators."
      action={
        <Button asChild variant="secondary">
          <Link href="/">Go to home</Link>
        </Button>
      }
    />
  );
}
