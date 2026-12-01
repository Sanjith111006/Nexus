import {
  Briefcase,
  DoorOpen,
  FlaskConical,
  MapPin,
  Presentation,
  type LucideIcon,
} from "lucide-react";
import { GlyphIcon, type MapGlyphName } from "@/components/map2d/glyphs";
import type { LocationType } from "@/lib/api/types";
import { cn } from "@/lib/cn";

/** Same symbols as the map legend (DESIGN.md §6.11, DD3): building glyphs where one exists. */
const GLYPH: Partial<Record<LocationType, MapGlyphName>> = {
  RESTROOM: "restroom",
  FACILITY: "facility",
  ENTRANCE: "entrance",
};

const LUCIDE: Record<LocationType, LucideIcon> = {
  ROOM: DoorOpen,
  LAB: FlaskConical,
  OFFICE: Briefcase,
  CLASSROOM: Presentation,
  RESTROOM: DoorOpen,
  FACILITY: MapPin,
  ENTRANCE: DoorOpen,
  OTHER: MapPin,
};

export const LOCATION_TYPE_LABEL: Record<LocationType, string> = {
  ROOM: "Room",
  LAB: "Lab",
  OFFICE: "Office",
  CLASSROOM: "Classroom",
  RESTROOM: "Restroom",
  FACILITY: "Facility",
  ENTRANCE: "Entrance",
  OTHER: "Other",
};

/** Plural labels for filter chips and empty states ("No labs on this floor."). */
export const LOCATION_TYPE_PLURAL: Record<LocationType, string> = {
  ROOM: "rooms",
  LAB: "labs",
  OFFICE: "offices",
  CLASSROOM: "classrooms",
  RESTROOM: "restrooms",
  FACILITY: "facilities",
  ENTRANCE: "entrances",
  OTHER: "other places",
};

/** Decorative location-type icon; the text next to it carries the meaning. */
export function LocationTypeIcon({
  type,
  className,
}: {
  readonly type: LocationType;
  readonly className?: string;
}) {
  const glyph = GLYPH[type];
  const classes = cn("size-icon-md shrink-0 text-fg-secondary", className);
  if (glyph) {
    return <GlyphIcon name={glyph} className={classes} />;
  }
  const Icon = LUCIDE[type];
  return <Icon aria-hidden="true" className={classes} />;
}
