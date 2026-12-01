"use client";

import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { Spinner } from "@/components/ui/Spinner";
import { useLocationSearch } from "@/hooks/useLocationSearch";
import type { Floor, Location, LocationType } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { readRecentPlaces, rememberRecentPlace } from "@/state/recentPlaces";
import { LocationTypeIcon } from "./LocationTypeIcon";

/** One selectable place in the list, from search results or local suggestions. */
export interface PlaceOption {
  readonly locationId: number;
  readonly name: string;
  readonly roomCode: string | null;
  readonly type: LocationType;
  readonly floorShortLabel: string;
  readonly floorName: string;
}

interface OptionGroup {
  readonly label: string | null;
  readonly options: readonly PlaceOption[];
}

export interface LocationSearchProps {
  /** Visible label, e.g. "From". */
  readonly label: string;
  /** Hide the label visually (the From/To markers make it obvious) but keep it for assistive tech. */
  readonly hideLabel?: boolean;
  readonly placeholder?: string;
  readonly buildingId: number | null;
  /** Text of the current selection, shown when the field is not being edited. */
  readonly selectedLabel: string | null;
  readonly onSelect: (locationId: number) => void;
  readonly onClear: () => void;
  /** Locations and floors of the building, for empty-query suggestions and floor badges. */
  readonly locations: readonly Location[];
  readonly floors: readonly Floor[];
  readonly disabled?: boolean;
  readonly error?: string | null;
  /** Extra control inside the field, e.g. the "Pick on map" button. */
  readonly trailing?: ReactNode;
  readonly id?: string;
}

const MAX_SUGGESTIONS = 5;

function toOption(location: Location, floors: ReadonlyMap<number, Floor>): PlaceOption | null {
  const floor = floors.get(location.floorId);
  if (!floor) return null;
  return {
    locationId: location.id,
    name: location.name,
    roomCode: location.roomCode,
    type: location.type,
    floorShortLabel: floor.shortLabel,
    floorName: floor.name,
  };
}

/** Matches are shown in weight 600, not colour (DESIGN.md §6.4). */
function Highlighted({ text, query }: { readonly text: string; readonly query: string }) {
  const index = query.length > 0 ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <span className="font-semibold">{text.slice(index, index + query.length)}</span>
      {text.slice(index + query.length)}
    </>
  );
}

/**
 * Location search combobox (DESIGN.md §6.4, PRD FR-SRCH-01–04): debounced server search,
 * "Entrances" and "Recent" suggestions when empty, full keyboard support, and the loading,
 * no-results and error states from PRD §10.3.
 */
export function LocationSearch({
  label,
  hideLabel = false,
  placeholder = "Search for a room or place",
  buildingId,
  selectedLabel,
  onSelect,
  onClear,
  locations,
  floors,
  disabled = false,
  error = null,
  trailing,
  id,
}: LocationSearchProps) {
  const generatedId = useId();
  const inputId = id ?? `${generatedId}-input`;
  const listboxId = `${generatedId}-listbox`;
  const errorId = `${generatedId}-error`;
  const inputRef = useRef<HTMLInputElement>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [recentIds, setRecentIds] = useState<readonly number[]>([]);

  const search = useLocationSearch(buildingId, isEditing ? query : "");
  const floorsById = useMemo(() => new Map(floors.map((floor) => [floor.id, floor])), [floors]);
  const trimmed = query.trim();

  const groups = useMemo<readonly OptionGroup[]>(() => {
    if (trimmed.length > 0) {
      const items = (search.data ?? []).map((result) => ({
        locationId: result.id,
        name: result.name,
        roomCode: result.roomCode,
        type: result.type,
        floorShortLabel: result.floorShortLabel,
        floorName: result.floorName,
      }));
      return items.length > 0 ? [{ label: null, options: items }] : [];
    }
    const byId = new Map(locations.map((location) => [location.id, location]));
    const entrances = locations
      .filter((location) => location.type === "ENTRANCE")
      .slice(0, MAX_SUGGESTIONS)
      .flatMap((location) => toOption(location, floorsById) ?? []);
    const recent = recentIds
      .flatMap((locationId) => {
        const location = byId.get(locationId);
        return location ? (toOption(location, floorsById) ?? []) : [];
      })
      .filter((option) => !entrances.some((entrance) => entrance.locationId === option.locationId));
    return [
      { label: "Entrances", options: entrances },
      { label: "Recent", options: recent },
    ].filter((group) => group.options.length > 0);
  }, [trimmed, search.data, locations, floorsById, recentIds]);

  const flatOptions = groups.flatMap((group) => group.options);
  const isSearching = trimmed.length > 0 && (search.isDebouncing || search.status === "loading");
  const showError = trimmed.length > 0 && search.status === "error" && !search.isDebouncing;
  const showNoResults =
    trimmed.length > 0 &&
    search.status === "success" &&
    !search.isDebouncing &&
    flatOptions.length === 0;
  const listVisible = open && (flatOptions.length > 0 || showError || showNoResults);
  const activeOption = activeIndex >= 0 ? flatOptions[activeIndex] : undefined;
  const optionId = (index: number) => `${generatedId}-option-${index}`;

  function startEditing() {
    if (disabled) return;
    if (buildingId !== null) setRecentIds(readRecentPlaces(buildingId));
    setIsEditing(true);
    setOpen(true);
  }

  function stopEditing() {
    setIsEditing(false);
    setOpen(false);
    setQuery("");
    setActiveIndex(-1);
  }

  function choose(option: PlaceOption) {
    if (buildingId !== null) rememberRecentPlace(buildingId, option.locationId);
    onSelect(option.locationId);
    stopEditing();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setOpen(true);
        setActiveIndex((index) =>
          flatOptions.length === 0 ? -1 : (index + 1) % flatOptions.length,
        );
        return;
      case "ArrowUp":
        event.preventDefault();
        setOpen(true);
        setActiveIndex((index) =>
          flatOptions.length === 0 ? -1 : index <= 0 ? flatOptions.length - 1 : index - 1,
        );
        return;
      case "Enter":
        if (open && activeOption) {
          event.preventDefault();
          choose(activeOption);
        }
        return;
      case "Escape":
        if (open || isEditing) {
          event.preventDefault();
          stopEditing();
        }
        return;
      default:
        return;
    }
  }

  const inputValue = isEditing ? query : (selectedLabel ?? "");
  const describedBy = error ? errorId : undefined;
  let optionIndex = -1;

  return (
    <div className="relative flex flex-col gap-1">
      <label htmlFor={inputId} className={cn("text-small font-medium", hideLabel && "sr-only")}>
        {label}
      </label>
      <div
        className={cn(
          "flex h-control items-center gap-2 rounded-md border bg-surface-card pr-1 pl-3",
          "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
          error ? "border-danger" : "border-line-strong",
          disabled && "opacity-60",
        )}
      >
        {isSearching ? (
          <Spinner size="sm" className="text-fg-secondary" />
        ) : (
          <Search aria-hidden="true" className="size-icon-sm shrink-0 text-fg-secondary" />
        )}
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-autocomplete="list"
          aria-expanded={listVisible}
          aria-controls={listboxId}
          aria-activedescendant={listVisible && activeOption ? optionId(activeIndex) : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          disabled={disabled}
          placeholder={placeholder}
          value={inputValue}
          onFocus={startEditing}
          onClick={startEditing}
          onBlur={() => {
            // Let a click on an option land before the list closes.
            setTimeout(stopEditing, 120);
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          className="h-full min-w-0 flex-1 truncate bg-transparent text-body text-fg-primary outline-none placeholder:text-fg-muted disabled:cursor-not-allowed"
        />
        {selectedLabel !== null && !isEditing ? (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            disabled={disabled}
            onClick={() => {
              onClear();
              inputRef.current?.focus();
            }}
            className="inline-flex size-control-sm shrink-0 items-center justify-center rounded-sm text-fg-secondary hover:bg-surface-hover hover:text-fg-primary"
          >
            <X aria-hidden="true" className="size-icon-sm" />
          </button>
        ) : null}
        {trailing}
      </div>
      {error ? (
        <span id={errorId} className="text-caption text-danger">
          {error}
        </span>
      ) : null}

      <ul
        id={listboxId}
        role="listbox"
        aria-label={`${label} suggestions`}
        hidden={!listVisible}
        className="absolute top-full right-0 left-0 z-popover mt-1 max-h-panel-md overflow-y-auto rounded-md border border-line-strong bg-surface-card p-1 shadow-level-3"
      >
        {showError ? (
          <li
            role="presentation"
            className="flex items-center justify-between gap-2 px-3 py-2 text-small text-fg-primary"
          >
            Search isn&apos;t working right now.
            <button
              type="button"
              className="font-semibold text-accent underline-offset-2 hover:underline"
              onMouseDown={(event) => event.preventDefault()}
              onClick={search.retry}
            >
              Retry
            </button>
          </li>
        ) : null}
        {showNoResults ? (
          <li role="presentation" className="px-3 py-2 text-small text-fg-secondary">
            No places match &lsquo;{trimmed}&rsquo;. Try a room number or a different name.
          </li>
        ) : null}
        {groups.map((group) => (
          <li key={group.label ?? "results"} role="presentation">
            {group.label ? (
              <p
                aria-hidden="true"
                className="px-3 pt-2 pb-1 text-overline text-fg-secondary uppercase"
              >
                {group.label}
              </p>
            ) : null}
            <ul role="group" aria-label={group.label ?? "Search results"}>
              {group.options.map((option) => {
                optionIndex += 1;
                const index = optionIndex;
                const active = index === activeIndex;
                return (
                  <li
                    key={option.locationId}
                    id={optionId(index)}
                    role="option"
                    aria-selected={active}
                    aria-label={[option.name, option.roomCode, option.floorName]
                      .filter(Boolean)
                      .join(", ")}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => choose(option)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={cn(
                      "flex min-h-touch cursor-pointer items-center gap-3 rounded-sm px-3 py-1",
                      active && "bg-surface-hover",
                    )}
                  >
                    <LocationTypeIcon type={option.type} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-body text-fg-primary">
                        <Highlighted text={option.name} query={trimmed} />
                      </span>
                      {option.roomCode ? (
                        <span className="font-mono text-data-sm text-fg-secondary">
                          <Highlighted text={option.roomCode} query={trimmed} />
                        </span>
                      ) : null}
                    </span>
                    <FloorBadge label={option.floorShortLabel} size="sm" />
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
