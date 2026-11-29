"use client";

import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useServerReachable } from "@/hooks/useServerReachable";
import { requestRetryAll } from "@/lib/api/reachability";
import { Banner } from "./Banner";

/**
 * Global "backend unreachable" banner (PRD §10.1). It floats under the top bar so page content
 * already on screen stays visible and nothing shifts; Retry re-runs every failed request.
 */
export function OfflineBanner() {
  const reachable = useServerReachable();
  if (reachable) {
    return null;
  }
  return (
    <div className="fixed inset-x-0 top-topbar z-popover mx-auto max-w-content px-4 pt-2">
      {/* Solid underlay: the banner's tinted surface is translucent and floats over content. */}
      <div className="rounded-md bg-surface-raised shadow-level-3">
        <Banner
          tone="danger"
          live="alert"
          action={
            <Button
              size="sm"
              variant="secondary"
              leadingIcon={<RotateCw className="size-icon-sm" />}
              onClick={requestRetryAll}
            >
              Retry
            </Button>
          }
        >
          Can&apos;t reach NEXUS servers. Check your connection.
        </Banner>
      </div>
    </div>
  );
}
