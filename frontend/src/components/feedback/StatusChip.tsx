import {
  Ban,
  CircleCheck,
  CircleOff,
  RefreshCw,
  WifiOff,
  Radio,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";

/** DESIGN.md §6.19 — the fixed set of statuses, each with an icon and a label. */
export type ChipStatus = "open" | "blocked" | "unavailable" | "live" | "reconnecting" | "offline";

const CHIP: Record<ChipStatus, { label: string; icon: LucideIcon; className: string }> = {
  open: { label: "Open", icon: CircleCheck, className: "bg-success/12 text-success" },
  blocked: { label: "Blocked", icon: Ban, className: "bg-danger/12 text-danger" },
  unavailable: { label: "Unavailable", icon: CircleOff, className: "bg-danger/12 text-danger" },
  live: { label: "Live", icon: Radio, className: "bg-success/12 text-success" },
  reconnecting: {
    label: "Reconnecting…",
    icon: RefreshCw,
    className: "bg-warning/12 text-warning",
  },
  offline: { label: "Offline", icon: WifiOff, className: "bg-danger/12 text-danger" },
};

interface StatusChipProps {
  readonly status: ChipStatus;
  /** Overrides the default label, e.g. "Live updates paused". */
  readonly label?: string;
  readonly className?: string;
}

export function StatusChip({ status, label, className }: StatusChipProps) {
  const { label: defaultLabel, icon: Icon, className: toneClass } = CHIP[status];
  return (
    <span
      className={cn(
        "inline-flex h-chip items-center gap-1 rounded-full px-2 text-caption whitespace-nowrap",
        toneClass,
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-icon-sm shrink-0" />
      {label ?? defaultLabel}
    </span>
  );
}
