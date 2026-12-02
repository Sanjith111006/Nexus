import type { KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import type { MapLocation } from "@/lib/map/types";
import { project, type ViewTransform } from "@/lib/map/viewTransform";
import { MapGlyph, type MapGlyphName } from "../glyphs";

/** Screen size a room needs before its code, then its name, is shown (DESIGN.md §6.11). */
export const ROOM_CODE_MIN_PIXELS = { width: 28, height: 14 } as const;
export const ROOM_NAME_MIN_PIXELS = { width: 88, height: 44 } as const;
const FACILITY_GLYPH_PIXELS = 16;
const LABEL_LINE_PIXELS = 16;
/** Approximate advance widths of `type.data.sm` (mono, 13 px) and `type.caption` (12 px). */
const CODE_CHAR_PIXELS = 7.8;
const NAME_CHAR_PIXELS = 6.6;
const LABEL_SIDE_PADDING_PIXELS = 4;

export function labelFits(text: string, isCode: boolean, roomWidthPixels: number): boolean {
  const width = text.length * (isCode ? CODE_CHAR_PIXELS : NAME_CHAR_PIXELS);
  return width <= roomWidthPixels - 2 * LABEL_SIDE_PADDING_PIXELS;
}

export function locationAccessibleName(location: MapLocation): string {
  return location.roomCode ? `${location.name}, ${location.roomCode}` : location.name;
}

function facilityGlyph(location: MapLocation): MapGlyphName | null {
  switch (location.type) {
    case "RESTROOM":
      return "restroom";
    case "FACILITY":
      return "facility";
    default:
      return null;
  }
}

function screenRect(location: MapLocation, transform: ViewTransform) {
  const origin = project(transform, location.rect);
  return {
    x: origin.x,
    y: origin.y,
    width: location.rect.width * transform.scale,
    height: location.rect.depth * transform.scale,
  };
}

interface RoomsLayerProps {
  readonly locations: readonly MapLocation[];
  readonly transform: ViewTransform;
  readonly selectedLocationId: number | null;
  /** When absent, rooms are drawn but are not interactive. */
  readonly onActivate?: ((location: MapLocation) => void) | undefined;
}

/** Room fills and outlines; each room is a focusable button when the map is interactive. */
export function RoomsLayer({
  locations,
  transform,
  selectedLocationId,
  onActivate,
}: RoomsLayerProps) {
  return (
    <g data-layer="rooms">
      {locations.map((location) => {
        const rect = screenRect(location, transform);
        const isSelected = location.id === selectedLocationId;
        const interactive = onActivate !== undefined;
        const activate = () => onActivate?.(location);
        const onKeyDown = (event: KeyboardEvent<SVGRectElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            activate();
          }
        };
        return (
          <rect
            key={location.id}
            data-location-id={location.id}
            x={rect.x}
            y={rect.y}
            width={rect.width}
            height={rect.height}
            stroke="var(--color-map-wall)"
            strokeWidth={1.5}
            className={cn(
              "transition-colors motion-instant",
              isSelected ? "fill-map-room-selected" : "fill-map-room",
              interactive && "cursor-pointer",
              interactive && !isSelected && "hover:fill-map-room-hover",
            )}
            {...(interactive
              ? {
                  role: "button",
                  tabIndex: 0,
                  "aria-label": locationAccessibleName(location),
                  "aria-pressed": isSelected,
                  onClick: activate,
                  onKeyDown,
                }
              : { "aria-hidden": true })}
          />
        );
      })}
    </g>
  );
}

/** Room code and name labels, shown as the room is large enough on screen. */
export function RoomLabelsLayer({
  locations,
  transform,
}: {
  readonly locations: readonly MapLocation[];
  readonly transform: ViewTransform;
}) {
  return (
    <g aria-hidden="true" data-layer="labels" className="pointer-events-none select-none">
      {locations.map((location) => {
        const rect = screenRect(location, transform);
        const showCode =
          rect.width >= ROOM_CODE_MIN_PIXELS.width && rect.height >= ROOM_CODE_MIN_PIXELS.height;
        const showName =
          rect.width >= ROOM_NAME_MIN_PIXELS.width && rect.height >= ROOM_NAME_MIN_PIXELS.height;
        const glyph = facilityGlyph(location);
        const showGlyph = glyph !== null && showName;
        const code = location.roomCode ?? (showName ? null : location.name);
        const centreX = rect.x + rect.width / 2;
        const centreY = rect.y + rect.height / 2;
        // A line is drawn only if it fits inside the room, so labels never spill over walls.
        const lines = [code, showName ? location.name : null].filter(
          (line): line is string =>
            line !== null && labelFits(line, line === location.roomCode, rect.width),
        );
        const firstLineY =
          centreY -
          ((lines.length - 1) * LABEL_LINE_PIXELS) / 2 +
          (showGlyph ? FACILITY_GLYPH_PIXELS / 2 : 0);
        return (
          <g key={location.id} data-label-for={location.id}>
            {showGlyph && glyph ? (
              <MapGlyph
                name={glyph}
                x={centreX}
                y={firstLineY - LABEL_LINE_PIXELS}
                size={FACILITY_GLYPH_PIXELS}
                className="text-fg-secondary"
              />
            ) : null}
            {showCode
              ? lines.map((line, index) => (
                  <text
                    key={index}
                    x={centreX}
                    y={firstLineY + index * LABEL_LINE_PIXELS}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className={
                      line === location.roomCode
                        ? "fill-fg-primary font-mono text-data-sm"
                        : "fill-fg-secondary text-caption"
                    }
                  >
                    {line}
                  </text>
                ))
              : null}
          </g>
        );
      })}
    </g>
  );
}
