import { Suspense } from "react";
import type { Metadata } from "next";
import { Skeleton } from "@/components/feedback/Skeleton";
import { PageShell } from "@/components/layout/PageShell";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Log in" };

/** `/login` — content page, 400 px column (DESIGN.md §12.5). No marketing panel. */
export default function LoginPage() {
  return (
    <PageShell width="narrow">
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-h1-mobile text-fg-primary md:text-h1">Your NEXUS account</h1>
          <p className="text-small text-fg-secondary">
            You don&apos;t need an account to find your way around a building.
          </p>
        </header>
        {/* useSearchParams needs a Suspense boundary for static rendering. */}
        <Suspense fallback={<Skeleton className="h-control-lg w-full" />}>
          <LoginForm />
        </Suspense>
      </div>
    </PageShell>
  );
}
