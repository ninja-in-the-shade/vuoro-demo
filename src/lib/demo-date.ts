import { format } from "date-fns";
import { fi } from "date-fns/locale";

/** Demo “busy Tuesday” shown in README and seed */
export const DEMO_DATE = new Date("2025-12-02T00:00:00.000Z");

export function formatDemoDateFi(): string {
  return format(DEMO_DATE, "d.M.yyyy", { locale: fi });
}

export function startOfDemoDay(): Date {
  return new Date(DEMO_DATE);
}

export function dateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function sameDay(a: Date, b: Date): boolean {
  return dateKey(a) === dateKey(b);
}