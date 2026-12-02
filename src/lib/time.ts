export const MINUTES_PER_DAY = 24 * 60;
export const MAX_SCHEDULE_MINUTE = MINUTES_PER_DAY - 1;
export const SCHEDULE_MINUTE_STEP = 5;

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function durationMinutes(start: string, end: string): number {
  return timeToMinutes(end) - timeToMinutes(start);
}

export function isWithinScheduleDay(mins: number): boolean {
  return mins >= 0 && mins <= MAX_SCHEDULE_MINUTE;
}

/** Defensive display: fold invalid stored times into 0–23:59. */
export function snapMinutesToScheduleStep(mins: number): number {
  if (!Number.isFinite(mins)) return 0;
  const snapped = Math.round(mins / SCHEDULE_MINUTE_STEP) * SCHEDULE_MINUTE_STEP;
  return Math.min(MAX_SCHEDULE_MINUTE, Math.max(0, snapped));
}

export function snapTimeToScheduleStep(time: string): string {
  const normalized = time.replace(".", ":").trim();
  const mins = timeToMinutes(normalized);
  if (!Number.isFinite(mins)) return "08:00";
  return minutesToTime(snapMinutesToScheduleStep(mins));
}

export function normalizeMinutesForDisplay(mins: number): number {
  if (!Number.isFinite(mins)) return 0;
  const wrapped = mins % MINUTES_PER_DAY;
  return wrapped < 0 ? wrapped + MINUTES_PER_DAY : wrapped;
}