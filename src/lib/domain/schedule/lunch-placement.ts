import { prisma } from "@/lib/db";
import { minutesToTime, timeToMinutes } from "@/lib/time";
import { startOfDay } from "date-fns";
import type { ShiftPlacement } from "@prisma/client";

const LUNCH_DURATION = 30;

export type LunchSlot = { start: string; end: string };

type ShiftForLunch = {
  startTime: string;
  endTime: string;
  placement?: ShiftPlacement;
  customerId?: string | null;
};

function clientShifts(shifts: ShiftForLunch[]) {
  return shifts.filter((s) => s.placement !== "HOLD" && s.customerId);
}

/** Place lunch immediately after the first client slot of the day. */
export function computeAutoLunch(shifts: ShiftForLunch[]): LunchSlot | null {
  const clients = clientShifts(shifts);
  if (clients.length === 0) return null;

  const sorted = [...clients].sort((a, b) => a.startTime.localeCompare(b.startTime));
  const anchorEnd = sorted[0].endTime;
  const next = sorted[1];
  const lunchStart = timeToMinutes(anchorEnd);
  const lunchEnd = lunchStart + LUNCH_DURATION;

  if (next) {
    const nextStart = timeToMinutes(next.startTime);
    if (lunchEnd > nextStart) {
      if (nextStart - lunchStart >= LUNCH_DURATION) {
        return {
          start: minutesToTime(lunchStart),
          end: minutesToTime(lunchStart + LUNCH_DURATION),
        };
      }
      return { start: "11:30", end: "12:00" };
    }
  }

  return {
    start: minutesToTime(lunchStart),
    end: minutesToTime(lunchEnd),
  };
}

export async function resolveLunchSlot(
  cleanerId: string,
  date: Date,
  shifts: ShiftForLunch[]
): Promise<LunchSlot | null> {
  const clients = clientShifts(shifts);
  if (clients.length === 0) return null;

  const dayStart = startOfDay(date);
  const plan = await prisma.cleanerDayPlan.findUnique({
    where: { cleanerId_date: { cleanerId, date: dayStart } },
  });

  if (plan?.lunchSource === "NONE") {
    return null;
  }

  if (plan?.lunchSource === "MANUAL") {
    return { start: plan.lunchStart, end: plan.lunchEnd };
  }

  const auto = computeAutoLunch(shifts);
  if (!auto) return null;

  await prisma.cleanerDayPlan.upsert({
    where: { cleanerId_date: { cleanerId, date: dayStart } },
    create: {
      cleanerId,
      date: dayStart,
      lunchStart: auto.start,
      lunchEnd: auto.end,
      lunchSource: "AUTO",
    },
    update:
      !plan || plan.lunchSource === "AUTO"
        ? { lunchStart: auto.start, lunchEnd: auto.end, lunchSource: "AUTO" }
        : plan.lunchSource === "NONE"
          ? {}
          : {},
  });

  return auto;
}