import { prisma } from "@/lib/db";
import { getWorkDayStart } from "./day-anchor";
import { customerIdForBlock, type TimelineBlockRef } from "./timeline-helpers";
import { getTravelMinutes } from "./travel";
import { minutesToTime, snapTimeToScheduleStep, timeToMinutes } from "@/lib/time";
import { startOfDay } from "date-fns";
import type { DaySlotType } from "@/lib/actions/schedule-actions";

const DEFAULT_DURATION = 120;

function timelineOrder(
  a: { sortOrder: number; startTime: string },
  b: { sortOrder: number; startTime: string }
): number {
  const so = a.sortOrder - b.sortOrder;
  if (so !== 0) return so;
  return a.startTime.localeCompare(b.startTime);
}

export async function suggestNextDaySlot(
  cleanerId: string,
  date: Date,
  opts: {
    slotType: DaySlotType;
    customerId?: string | null;
    durationMinutes?: number;
  }
): Promise<{ startTime: string; endTime: string }> {
  const dayStart = startOfDay(date);
  const duration = opts.durationMinutes ?? DEFAULT_DURATION;

  const rawBlocks = await prisma.scheduleBlock.findMany({
    where: { cleanerId, date: dayStart, blockType: { not: "TRAVEL" } },
    orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }],
    include: { shift: true },
  });

  const refs: TimelineBlockRef[] = rawBlocks.map((b) => ({
    id: b.id,
    blockType: b.blockType,
    startTime: b.startTime,
    endTime: b.endTime,
    fromCustomerId: b.fromCustomerId,
    toCustomerId: b.toCustomerId,
    shift: b.shift
      ? { placement: b.shift.placement, customerId: b.shift.customerId }
      : null,
  }));

  let startMin: number;
  if (refs.length === 0) {
    const anchor = await getWorkDayStart(cleanerId, dayStart);
    startMin = timeToMinutes(anchor);
  } else {
    const sorted = [...rawBlocks].sort(timelineOrder);
    const last = sorted[sorted.length - 1];
    const lastRef: TimelineBlockRef = {
      id: last.id,
      blockType: last.blockType,
      startTime: last.startTime,
      endTime: last.endTime,
      fromCustomerId: last.fromCustomerId,
      toCustomerId: last.toCustomerId,
      shift: last.shift
        ? { placement: last.shift.placement, customerId: last.shift.customerId }
        : null,
    };
    startMin = timeToMinutes(last.endTime);

    if (opts.slotType === "CLEANING" && opts.customerId) {
      const fromId = customerIdForBlock(lastRef);
      if (fromId) {
        const travel = await getTravelMinutes(fromId, opts.customerId);
        startMin += travel;
      }
    }
  }

  return {
    startTime: snapTimeToScheduleStep(minutesToTime(startMin)),
    endTime: snapTimeToScheduleStep(minutesToTime(startMin + duration)),
  };
}