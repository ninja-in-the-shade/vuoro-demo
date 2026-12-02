import { prisma } from "@/lib/db";
import { timeToMinutes } from "@/lib/time";
import { startOfDay } from "date-fns";

const DEFAULT_WORK_DAY_START = "08:00";

export async function earliestStartOnDay(
  cleanerId: string,
  date: Date
): Promise<string | null> {
  const dayStart = startOfDay(date);
  const [shifts, lunchBlocks] = await Promise.all([
    prisma.cleaningShift.findMany({
      where: { cleanerId, date: dayStart, status: "ACTIVE" },
      select: { startTime: true },
    }),
    prisma.scheduleBlock.findMany({
      where: {
        cleanerId,
        date: dayStart,
        blockType: "LUNCH",
      },
      select: { startTime: true },
    }),
  ]);

  const starts = [...shifts.map((s) => s.startTime), ...lunchBlocks.map((b) => b.startTime)];
  if (starts.length === 0) return null;

  return starts.reduce((min, t) =>
    timeToMinutes(t) < timeToMinutes(min) ? t : min
  );
}

export async function getWorkDayStart(
  cleanerId: string,
  date: Date
): Promise<string> {
  const dayStart = startOfDay(date);
  const plan = await prisma.cleanerDayPlan.findUnique({
    where: { cleanerId_date: { cleanerId, date: dayStart } },
  });
  if (plan?.workDayStart) return plan.workDayStart;

  const earliest = await earliestStartOnDay(cleanerId, dayStart);
  return earliest ?? DEFAULT_WORK_DAY_START;
}

async function upsertPlanWorkDayStart(
  cleanerId: string,
  date: Date,
  workDayStart: string
): Promise<void> {
  const dayStart = startOfDay(date);
  const existing = await prisma.cleanerDayPlan.findUnique({
    where: { cleanerId_date: { cleanerId, date: dayStart } },
  });
  if (existing) {
    await prisma.cleanerDayPlan.update({
      where: { cleanerId_date: { cleanerId, date: dayStart } },
      data: { workDayStart },
    });
    return;
  }
  await prisma.cleanerDayPlan.create({
    data: {
      cleanerId,
      date: dayStart,
      lunchStart: workDayStart,
      lunchEnd: workDayStart,
      lunchSource: "AUTO",
      workDayStart,
    },
  });
}

/** Set anchor when the day has no workDayStart yet (first shift of the day). */
export async function ensureWorkDayStart(
  cleanerId: string,
  date: Date,
  candidateStart: string
): Promise<void> {
  const dayStart = startOfDay(date);
  const plan = await prisma.cleanerDayPlan.findUnique({
    where: { cleanerId_date: { cleanerId, date: dayStart } },
  });
  if (plan?.workDayStart) return;

  const shiftCount = await prisma.cleaningShift.count({
    where: { cleanerId, date: dayStart, status: "ACTIVE" },
  });
  if (shiftCount <= 1) {
    await upsertPlanWorkDayStart(cleanerId, dayStart, candidateStart);
  }
}

/** After an explicit time edit, move anchor only when the edited row was the day start or is now earlier. */
export async function syncWorkDayStartAfterTimeEdit(
  cleanerId: string,
  date: Date,
  previousStartTime: string,
  newStartTime: string
): Promise<void> {
  const dayStart = startOfDay(date);
  const anchor = await getWorkDayStart(cleanerId, dayStart);
  const wasAnchor =
    timeToMinutes(previousStartTime) === timeToMinutes(anchor);
  const movesEarlier = timeToMinutes(newStartTime) < timeToMinutes(anchor);
  if (!wasAnchor && !movesEarlier) return;

  const earliest = await earliestStartOnDay(cleanerId, dayStart);
  if (earliest) {
    await upsertPlanWorkDayStart(cleanerId, dayStart, earliest);
  }
}