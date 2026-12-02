"use client";

import { useRealtimeStatus } from "@/hooks/useRealtime";
import { StatusChip } from "./StatusChip";

/**
 * Live connection indicator (DESIGN.md §6.22, IMPLEMENTATION_PLAN T17.2): hidden while connected
 * or when no page needs live updates; "Live updates paused — reconnecting…" while the link is
 * retried (PRD §10.1); "Offline" once the backend looks unreachable.
 */
export function LiveIndicator() {
  const status = useRealtimeStatus();
  if (status === "reconnecting") {
    return (
      <span role="status">
        <StatusChip status="reconnecting" label="Live updates paused — reconnecting…" />
      </span>
    );
  }
  if (status === "offline") {
    return (
      <span role="status">
        <StatusChip status="offline" />
      </span>
    );
  }
  return null;
}
