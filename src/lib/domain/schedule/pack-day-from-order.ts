import { prisma } from "@/lib/db";
import {
  durationMinutes,
  isWithinScheduleDay,
  minutesToTime,
  timeToMinutes,
} from "@/lib/time";
import { getWorkDayStart } from "./day-anchor";
import { startOfDay } from "date-fns";
import { getTravelMinutes } from "./travel";
import { validateDayBlocks } from "./validate-day";
import {
  emitNotificationsForRipple,
  snapshotShiftsForCleaner,
} from "../notifications/emit-shift-notifications";
import { customerIdForBlock } from "./timeline-helpers";

export async function orderedBlockIdsForDay(
  cleanerId: string,
  date: Date
): Promise<string[]> {
  const dayStart = startOfDay(date);
  const blocks = await prisma.scheduleBlock.findMany({
    where: { cleanerId, date: dayStart, blockType: { not: "TRAVEL" } },
    orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }],
    select: { id: true },
  });
  return blocks.map((b) => b.id);
}

export async function packDayFromOrder(
  cleanerId: string,
  date: Date,
  orderedBlockIds: string[],
  options?: { plannerOverride?: boolean; excludeNotifyShiftIds?: string[] }
): Promise<{ ok: boolean; errors?: string[]; warnings?: string[] }> {
  const dayStart = startOfDay(date);

  await prisma.scheduleBlock.deleteMany({
    where: { cleanerId, date: dayStart, blockType: "TRAVEL" },
  });

  const blocks = await prisma.scheduleBlock.findMany({
    where: { cleanerId, date: dayStart },
    orderBy: [{ startTime: "asc" }, { sortOrder: "asc" }],
    include: { shift: true },
  });

  const visible = blocks.filter((b) => b.blockType !== "TRAVEL");
  const idSet = new Set(visible.map((b) => b.id));

  const ordered = orderedBlockIds.filter((id) => idSet.has(id));
  if (ordered.length !== visible.length) {
    return { ok: false, errors: ["Järjestys ei vastaa päivän lohkoja"] };
  }

  const queue = ordered.map((id) => visible.find((b) => b.id === id)!);

  const anchor = await getWorkDayStart(cleanerId, dayStart);
  const beforeMap = await snapshotShiftsForCleaner(cleanerId, dayStart);

  let cursor = timeToMinutes(anchor);
  let lastRealCustomerId: string | null = null;

  for (let i = 0; i < queue.length; i++) {
    const block = queue[i];
    const ref = {
      id: block.id,
      blockType: block.blockType,
      startTime: block.startTime,
      endTime: block.endTime,
      fromCustomerId: block.fromCustomerId,
      toCustomerId: block.toCustomerId,
      shift: block.shift,
    };
    const nextCustomerId = customerIdForBlock(ref);

    if (nextCustomerId && lastRealCustomerId) {
      const travel = await getTravelMinutes(lastRealCustomerId, nextCustomerId);
      cursor += travel;
    }

    const dur = durationMinutes(block.startTime, block.endTime);
    if (!isWithinScheduleDay(cursor) || !isWithinScheduleDay(cursor + dur)) {
      return {
        ok: false,
        errors: [
          "Päivä ei mahdu kalenteriin (yli klo 24:00). Lyhennä vuoroja tai siirrä osa toiselle päivälle.",
        ],
      };
    }
    const newStart = minutesToTime(cursor);
    const newEnd = minutesToTime(cursor + dur);
    cursor += dur;

    await prisma.scheduleBlock.update({
      where: { id: block.id },
      data: { startTime: newStart, endTime: newEnd, sortOrder: i },
    });

    if (block.blockType === "CLEANING" && block.shiftId) {
      await prisma.cleaningShift.update({
        where: { id: block.shiftId },
        data: { startTime: newStart, endTime: newEnd },
      });
    }

    if (block.blockType === "LUNCH") {
      await prisma.cleanerDayPlan.upsert({
        where: { cleanerId_date: { cleanerId, date: dayStart } },
        create: {
          cleanerId,
          date: dayStart,
          lunchStart: newStart,
          lunchEnd: newEnd,
          lunchSource: "MANUAL",
        },
        update: {
          lunchStart: newStart,
          lunchEnd: newEnd,
          lunchSource: "MANUAL",
        },
      });
    }

    if (nextCustomerId) {
      lastRealCustomerId = nextCustomerId;
    }
  }

  const afterBlocks = await prisma.scheduleBlock.findMany({
    where: { cleanerId, date: dayStart, blockType: { not: "TRAVEL" } },
    orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }],
    include: { shift: true },
  });

  for (let i = 0; i < afterBlocks.length; i++) {
    await prisma.scheduleBlock.update({
      where: { id: afterBlocks[i].id },
      data: { sortOrder: i },
    });
  }

  const warnings = await validateDayBlocks(
    afterBlocks.map((b) => ({
      id: b.id,
      blockType: b.blockType,
      startTime: b.startTime,
      endTime: b.endTime,
      fromCustomerId: b.fromCustomerId,
      toCustomerId: b.toCustomerId,
      shiftId: b.shiftId,
      sortOrder: b.sortOrder,
      shift: b.shift
        ? {
            placement: b.shift.placement,
            customerId: b.shift.customerId,
          }
        : null,
    }))
  );

  const blocked =
    !options?.plannerOverride &&
    warnings.some((w) => w.code === "OVERLAP");

  if (blocked) {
    return {
      ok: false,
      errors: ["Järjestys estetty: korjaa päällekkäisyydet."],
      warnings: warnings.map((w) => w.message),
    };
  }

  await emitNotificationsForRipple(
    cleanerId,
    dayStart,
    beforeMap,
    options?.excludeNotifyShiftIds ?? []
  );

  return { ok: true, warnings: warnings.map((w) => w.message) };
}

export function isQueueRow(block: {
  blockType: string;
  shiftId: string | null;
  shift?: { placement?: string; customerId: string | null } | null;
}): boolean {
  if (block.blockType === "TRAVEL") return false;
  if (block.blockType === "LUNCH") return true;
  if (block.blockType === "CLEANING" && block.shiftId) return true;
  return false;
}