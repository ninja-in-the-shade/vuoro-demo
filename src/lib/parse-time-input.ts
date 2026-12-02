import { formatClock } from "@/lib/format-time";
import { minutesToTime, snapTimeToScheduleStep, timeToMinutes } from "@/lib/time";

/** Parse loose user input into HH:MM, or null if not parseable. */
export function parseLooseTimeInput(raw: string): string | null {
  const trimmed = raw.replace(/\s/g, "").replace(".", ":");
  if (!trimmed) return null;

  if (/^\d{1,2}:\d{1,2}$/.test(trimmed)) {
    const [h, m] = trimmed.split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return minutesToTime(h * 60 + m);
  }

  if (/^\d{3,4}$/.test(trimmed)) {
    const padded = trimmed.padStart(4, "0");
    const h = Number(padded.slice(0, -2));
    const m = Number(padded.slice(-2));
    if (h > 23 || m > 59) return null;
    return minutesToTime(h * 60 + m);
  }

  return null;
}

/** Normalize for display and form submit; falls back on invalid input. */
export function normalizeTimeInput(
  raw: string,
  fallback: string
): string {
  const loose = parseLooseTimeInput(raw);
  if (loose) return formatClock(snapTimeToScheduleStep(loose));
  if (/^\d{2}:\d{2}$/.test(formatClock(raw))) {
    return formatClock(snapTimeToScheduleStep(raw));
  }
  return formatClock(snapTimeToScheduleStep(fallback));
}

export function isValidTimeHHMM(t: string): boolean {
  const m = timeToMinutes(formatClock(t));
  return m >= 0 && m < 24 * 60;
}