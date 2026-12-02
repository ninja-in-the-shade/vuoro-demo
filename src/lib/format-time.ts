import {
  normalizeMinutesForDisplay,
  snapTimeToScheduleStep,
  timeToMinutes,
  minutesToTime,
} from "@/lib/time";

/** Normalize stored time and always display with HH:MM (colon). */
export function formatClock(time: string): string {
  const normalized = time.replace(".", ":").trim();
  const parts = normalized.split(":");
  if (parts.length < 2) return normalized;
  const rawMins = timeToMinutes(normalized);
  if (rawMins >= 24 * 60 || rawMins < 0) {
    return minutesToTime(normalizeMinutesForDisplay(rawMins));
  }
  const snapped = snapTimeToScheduleStep(normalized);
  const snappedParts = snapped.split(":");
  const h = String(Number(snappedParts[0])).padStart(2, "0");
  const m = String(Number(snappedParts[1])).padStart(2, "0");
  return `${h}:${m}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${formatClock(start)}–${formatClock(end)}`;
}