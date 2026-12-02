import { prisma } from "@/lib/db";
import { startOfDay } from "date-fns";
import { resolveLunchSlot } from "./lunch-placement";

function isRealCleaning(shift: {
  placement: string;
  customerId: string | null;
}) {
  return shift.placement === "CLEANING" && !!shift.customerId;
}

/** Sync timeline rows from shifts (+ optional auto lunch). Option A: no TRAVEL blocks. */
export async function rebuildBlocksForCleanerDay(
  cleanerId: string,
  date: Date
): Promise<void> {
  const dayStart = startOfDay(date);

  await prisma.scheduleBlock.deleteMany({
    where: { cleanerId, date: dayStart, blockType: "TRAVEL" },
  });

  const shifts = await prisma.cleaningShift.findMany({
    where: {
      cleanerId,
      date: dayStart,
      status: "ACTIVE",
    },
    orderBy: { startTime: "asc" },
  });

  const manualBlocks = await prisma.scheduleBlock.findMany({
    where: { cleanerId, date: dayStart, blockSource: "MANUAL" },
  });
  const manualTravel = manualBlocks.filter((b) => b.blockType === "TRAVEL");
  for (const t of manualTravel) {
    await prisma.scheduleBlock.delete({ where: { id: t.id } });
  }
  const hasManualLunch = manualBlocks.some((b) => b.blockType === "LUNCH");
  const dayPlan = await prisma.cleanerDayPlan.findUnique({
    where: { cleanerId_date: { cleanerId, date: dayStart } },
  });
  const skipAutoLunch = hasManualLunch || dayPlan?.lunchSource === "NONE";

  await prisma.scheduleBlock.deleteMany({
    where: { cleanerId, date: dayStart, blockSource: "AUTO" },
  });

  if (shifts.length === 0) {
    await prisma.scheduleBlock.deleteMany({
      where: { cleanerId, date: dayStart },
    });
    return;
  }

  const lunch = skipAutoLunch
    ? null
    : await resolveLunchSlot(cleanerId, dayStart, shifts);

  const blocks: {
    shiftId: string | null;
    blockType: "CLEANING" | "LUNCH";
    startTime: string;
    endTime: string;
    sortOrder: number;
    fromCustomerId?: string;
    toCustomerId?: string;
  }[] = [];

  let sortOrder = 0;
  let insertedLunch = hasManualLunch;

  const firstRealIndex = shifts.findIndex((s) => isRealCleaning(s));

  for (let i = 0; i < shifts.length; i++) {
    const shift = shifts[i];

    blocks.push({
      shiftId: shift.id,
      blockType: "CLEANING",
      startTime: shift.startTime,
      endTime: shift.endTime,
      sortOrder: sortOrder++,
      fromCustomerId: shift.customerId ?? undefined,
      toCustomerId: shift.customerId ?? undefined,
    });

    if (!insertedLunch && lunch && i === firstRealIndex) {
      blocks.push({
        shiftId: null,
        blockType: "LUNCH",
        startTime: lunch.start,
        endTime: lunch.end,
        sortOrder: sortOrder++,
      });
      insertedLunch = true;
    }
  }

  await prisma.scheduleBlock.createMany({
    data: blocks.map((b) => ({
      cleanerId,
      date: dayStart,
      shiftId: b.shiftId,
      blockType: b.blockType,
      blockSource: "AUTO" as const,
      startTime: b.startTime,
      endTime: b.endTime,
      sortOrder: b.sortOrder,
      fromCustomerId: b.fromCustomerId ?? null,
      toCustomerId: b.toCustomerId ?? null,
    })),
  });
}