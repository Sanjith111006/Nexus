"use client";

import { Accessibility } from "lucide-react";
import { GlyphIcon } from "@/components/map2d/glyphs";
import { Switch } from "@/components/ui/Switch";
import type { Preferences } from "@/lib/api/types";
import { isAvoidStairsLocked } from "@/state/preferences";

interface PreferenceTogglesProps {
  readonly preferences: Preferences;
  readonly onChange: (preferences: Preferences) => void;
  readonly disabled?: boolean;
}

export const LOCKED_AVOID_STAIRS_HINT = "Included in wheelchair accessible";

/**
 * Route preferences (DESIGN.md §6.6, PRD FR-ACC-01–05). Wheelchair accessible turns on
 * Avoid stairs and locks it; the user's own Avoid stairs choice comes back when it is turned off.
 */
export function PreferenceToggles({
  preferences,
  onChange,
  disabled = false,
}: PreferenceTogglesProps) {
  const locked = isAvoidStairsLocked(preferences);
  return (
    <fieldset className="flex flex-col gap-1" disabled={disabled}>
      <legend className="mb-1 text-overline text-fg-secondary uppercase">Preferences</legend>
      <Switch
        label="Wheelchair accessible"
        icon={<Accessibility className="size-icon-md" />}
        checked={preferences.wheelchairAccessible}
        disabled={disabled}
        onCheckedChange={(checked) => onChange({ ...preferences, wheelchairAccessible: checked })}
      />
      <Switch
        label="Avoid stairs"
        icon={<GlyphIcon name="stairs" className="size-icon-md" />}
        checked={locked || preferences.avoidStairs}
        disabled={disabled || locked}
        {...(locked ? { helperText: LOCKED_AVOID_STAIRS_HINT } : {})}
        onCheckedChange={(checked) => onChange({ ...preferences, avoidStairs: checked })}
      />
      <Switch
        label="Prefer elevator"
        icon={<GlyphIcon name="elevator" className="size-icon-md" />}
        checked={preferences.preferElevator}
        disabled={disabled}
        onCheckedChange={(checked) => onChange({ ...preferences, preferElevator: checked })}
      />
    </fieldset>
  );
}
