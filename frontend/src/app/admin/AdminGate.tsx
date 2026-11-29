"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { NotAuthorized } from "@/components/feedback/NotAuthorized";
import { Skeleton } from "@/components/feedback/Skeleton";
import { useCurrentUser } from "@/lib/auth/CurrentUserContext";
import { loginHref } from "@/lib/auth/nextPath";

/**
 * Shows admin content only after `/api/auth/me` confirms the ADMIN role (ARCHITECTURE.md §4.1).
 * This is UX only — every admin endpoint is protected by the backend (AGENTS.md §0 rule 4).
 */
export function AdminGate({ children }: { readonly children: ReactNode }) {
  const { state, isAdmin } = useCurrentUser();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.status === "guest") {
      router.replace(loginHref(pathname));
    }
  }, [state.status, router, pathname]);

  if (state.status === "loading" || state.status === "guest") {
    return (
      <div role="status" aria-label="Checking access" className="flex flex-col gap-4">
        <Skeleton className="h-10 w-full max-w-menu" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }
  if (!isAdmin) {
    return <NotAuthorized />;
  }
  return <>{children}</>;
}
