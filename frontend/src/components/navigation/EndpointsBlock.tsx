"use client";

import { ArrowDownUp, Crosshair, MapPin } from "lucide-react";
import { IconButton } from "@/components/ui/IconButton";
import type { Floor, Location } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import type { ResolvedEndpoint } from "@/state/endpoints";
import { LocationSearch } from "./LocationSearch";

export type EndpointRole = "from" | "to";

interface EndpointsBlockProps {
  readonly buildingId: number | null;
  readonly from: ResolvedEndpoint | null;
  readonly to: ResolvedEndpoint | null;
  readonly locations: readonly Location[];
  readonly floors: readonly Floor[];
  readonly onSelectLocation: (role: EndpointRole, locationId: number) => void;
  readonly onClear: (role: EndpointRole) => void;
  readonly onSwap: () => void;
  /** Starts map-pick mode for one field; omit to hide the buttons (e.g. no map yet). */
  readonly onPickOnMap?: (role: EndpointRole) => void;
  readonly pickingRole?: EndpointRole | null;
  readonly errors?: Partial<Record<EndpointRole, string | null>>;
  readonly disabled?: boolean;
}

const ROLE_LABEL: Record<EndpointRole, string> = { from: "From", to: "To" };

/**
 * Route endpoints (DESIGN.md §6.5): two search fields joined by a dotted line, with a hollow
 * `accent.secondary` circle for From and a `success` pin for To, a swap button, and
 * "Pick on map" inside each field.
 */
export function EndpointsBlock({
  buildingId,
  from,
  to,
  locations,
  floors,
  onSelectLocation,
  onClear,
  onSwap,
  onPickOnMap,
  pickingRole = null,
  errors = {},
  disabled = false,
}: EndpointsBlockProps) {
  function field(role: EndpointRole) {
    const selected = role === "from" ? from : to;
    const picking = pickingRole === role;
    return (
      <LocationSearch
        id={`endpoint-${role}`}
        label={ROLE_LABEL[role]}
        placeholder={role === "from" ? "Choose a start" : "Choose a destination"}
        buildingId={buildingId}
        selectedLabel={selected?.label ?? null}
        onSelect={(locationId) => onSelectLocation(role, locationId)}
        onClear={() => onClear(role)}
        locations={locations}
        floors={floors}
        disabled={disabled}
        error={errors[role] ?? null}
        trailing={
          onPickOnMap ? (
            <IconButton
              size="sm"
              label={
                role === "from" ? "Pick your start on the map" : "Pick your destination on the map"
              }
              aria-pressed={picking}
              disabled={disabled}
              className={cn(picking && "bg-surface-selected text-accent")}
              icon={<Crosshair className="size-icon-sm" />}
              onClick={() => onPickOnMap(role)}
            />
          ) : null
        }
      />
    );
  }

  return (
    <div className="flex items-stretch gap-2">
      {/* Markers and the dotted connector are decorative; the labels say From and To. */}
      <div aria-hidden="true" className="flex w-6 flex-col items-center pt-8 pb-3">
        <span className="size-4 shrink-0 rounded-full border-2 border-accent-secondary" />
        <span className="my-1 w-0 flex-1 border-l-2 border-dotted border-line-strong" />
        <MapPin className="size-icon-md shrink-0 fill-success text-surface-base" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        {field("from")}
        {field("to")}
      </div>
      <div className="flex items-center pt-6">
        <IconButton
          label="Swap start and destination"
          disabled={disabled || (from === null && to === null)}
          icon={<ArrowDownUp className="size-icon-md" />}
          onClick={onSwap}
        />
      </div>
    </div>
  );
}
