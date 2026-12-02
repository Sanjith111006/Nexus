"use client";

import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { FloorBadge } from "@/components/floor/FloorBadge";
import { cn } from "@/lib/cn";

export interface EntityOption {
  readonly id: number;
  /** Main text, e.g. a node code "G_J1". */
  readonly primary: string;
  /** Secondary text, e.g. the node name. */
  readonly secondary?: string | null;
  /** Floor badge text, e.g. "G". */
  readonly floorLabel?: string | null;
}

interface EntityComboboxProps {
  readonly id: string;
  readonly label: string;
  readonly options: readonly EntityOption[];
  readonly value: number | null;
  readonly onChange: (id: number | null) => void;
  readonly placeholder?: string;
  readonly error?: string | null;
  readonly hint?: string | null;
  readonly disabled?: boolean;
  readonly optional?: boolean;
}

const MAX_VISIBLE_OPTIONS = 50;

/**
 * Searchable picker for references (DESIGN.md §7.2 "References"): shows code + name + floor
 * badge, never a raw ID field. Filters the already-loaded options on the client.
 */
export function EntityCombobox({
  id,
  label,
  options,
  value,
  onChange,
  placeholder = "Search",
  error = null,
  hint = null,
  disabled = false,
  optional = false,
}: EntityComboboxProps) {
  const listboxId = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-message`;
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const selected = options.find((option) => option.id === value) ?? null;
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = needle
      ? options.filter((option) =>
          `${option.primary} ${option.secondary ?? ""}`.toLowerCase().includes(needle),
        )
      : options;
    return filtered.slice(0, MAX_VISIBLE_OPTIONS);
  }, [options, query]);
  const open = editing && matches.length > 0;
  const active = activeIndex >= 0 ? matches[activeIndex] : undefined;

  function close() {
    setEditing(false);
    setQuery("");
    setActiveIndex(-1);
  }

  function choose(option: EntityOption) {
    onChange(option.id);
    close();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setEditing(true);
      setActiveIndex((index) => (matches.length ? (index + 1) % matches.length : -1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setEditing(true);
      setActiveIndex((index) =>
        matches.length ? (index <= 0 ? matches.length - 1 : index - 1) : -1,
      );
    } else if (event.key === "Enter" && open && active) {
      event.preventDefault();
      choose(active);
    } else if (event.key === "Escape" && editing) {
      event.preventDefault();
      close();
    }
  }

  const display = selected
    ? `${selected.primary}${selected.secondary ? ` — ${selected.secondary}` : ""}`
    : "";
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="relative flex flex-col gap-1">
      <label htmlFor={id} className="text-small font-medium text-fg-primary">
        {label}
        {optional ? <span className="font-normal text-fg-secondary"> (optional)</span> : null}
      </label>
      {hint ? (
        <span id={hintId} className="text-caption text-fg-secondary">
          {hint}
        </span>
      ) : null}
      <div
        className={cn(
          "flex h-control items-center gap-2 rounded-md border bg-surface-card px-3",
          "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent",
          error ? "border-danger" : "border-line-strong",
          disabled && "opacity-60",
        )}
      >
        {selected?.floorLabel && !editing ? (
          <FloorBadge label={selected.floorLabel} size="sm" />
        ) : null}
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={open && active ? `${listboxId}-${activeIndex}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          value={editing ? query : display}
          onFocus={() => setEditing(true)}
          onBlur={() => setTimeout(close, 120)}
          onChange={(event) => {
            setQuery(event.target.value);
            setEditing(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-body text-fg-primary outline-none placeholder:text-fg-muted"
        />
        <ChevronDown aria-hidden="true" className="size-icon-sm shrink-0 text-fg-secondary" />
      </div>
      {error ? (
        <span id={errorId} className="text-caption text-danger">
          {error}
        </span>
      ) : null}
      <ul
        id={listboxId}
        role="listbox"
        aria-label={`${label} options`}
        hidden={!open}
        className="absolute top-full right-0 left-0 z-popover mt-1 max-h-panel-md overflow-y-auto rounded-md border border-line-strong bg-surface-card p-1 shadow-level-3"
      >
        {matches.map((option, index) => (
          <li
            key={option.id}
            id={`${listboxId}-${index}`}
            role="option"
            aria-selected={option.id === value}
            aria-label={[
              option.primary,
              option.secondary,
              option.floorLabel ? `floor ${option.floorLabel}` : null,
            ]
              .filter(Boolean)
              .join(", ")}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => choose(option)}
            onMouseEnter={() => setActiveIndex(index)}
            className={cn(
              "flex min-h-touch cursor-pointer items-center gap-3 rounded-sm px-3",
              index === activeIndex && "bg-surface-hover",
            )}
          >
            <span className="font-mono text-data-sm text-fg-primary">{option.primary}</span>
            {option.secondary ? (
              <span className="min-w-0 flex-1 truncate text-small text-fg-secondary">
                {option.secondary}
              </span>
            ) : (
              <span className="flex-1" />
            )}
            {option.floorLabel ? <FloorBadge label={option.floorLabel} size="sm" /> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
