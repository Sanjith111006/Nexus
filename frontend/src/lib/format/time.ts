import { THIN_SPACE } from "./distance";

/**
 * Time formatting (DESIGN.md §4.3, §6.8, §13).
 * Walking times arrive as whole seconds (API.md §6.3 `estimatedTimeSeconds`);
 * algorithm timings arrive as microseconds (`averageExecutionTimeMicros`).
 */

const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const MICROS_PER_MILLI = 1000;
const SMALL_MILLIS_THRESHOLD = 0.1;

function wholeSeconds(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  return Math.round(seconds);
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/** Route summary form: `45 s`, `1 min 05 s`, `2 min 00 s`, `1 h 02 min`. */
export function formatDuration(seconds: number): string {
  const total = wholeSeconds(seconds);
  const hours = Math.floor(total / SECONDS_PER_HOUR);
  const minutes = Math.floor((total % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE);
  const rest = total % SECONDS_PER_MINUTE;
  const sp = THIN_SPACE;
  if (hours > 0) {
    return `${hours}${sp}h ${twoDigits(minutes)}${sp}min`;
  }
  if (minutes > 0) {
    return `${minutes}${sp}min ${twoDigits(rest)}${sp}s`;
  }
  return `${rest}${sp}s`;
}

/** Short form allowed for times ≥ 60 s (DESIGN.md §13): `about 1 min`; below that, `45 s`. */
export function formatDurationApprox(seconds: number): string {
  const total = wholeSeconds(seconds);
  if (total < SECONDS_PER_MINUTE) {
    return `${total}${THIN_SPACE}s`;
  }
  return `about ${Math.round(total / SECONDS_PER_MINUTE)}${THIN_SPACE}min`;
}

/** Screen-reader wording: `about 1 minute`, `45 seconds`. */
export function formatDurationSpoken(seconds: number): string {
  const total = wholeSeconds(seconds);
  if (total < SECONDS_PER_MINUTE) {
    return total === 1 ? "1 second" : `${total} seconds`;
  }
  const minutes = Math.round(total / SECONDS_PER_MINUTE);
  return minutes === 1 ? "about 1 minute" : `about ${minutes} minutes`;
}

/** Algorithm execution time from microseconds: `0.8 ms`, `12.4 ms`, `0.04 ms`. */
export function formatExecutionTime(micros: number): string {
  const millis = Number.isFinite(micros) && micros > 0 ? micros / MICROS_PER_MILLI : 0;
  const digits = millis > 0 && millis < SMALL_MILLIS_THRESHOLD ? 2 : 1;
  return `${millis.toFixed(digits)}${THIN_SPACE}ms`;
}
