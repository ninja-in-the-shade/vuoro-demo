import { prisma } from "@/lib/db";
import { durationMinutes, minutesToTime, timeToMinutes } from "@/lib/time";
import { getTravelMinutes } from "./travel";
import { startOfDay } from "date-fns";

export async function suggestShiftSlot(
  targetCleanerId: string,
  date: Date,
  startTime: string,
  endTime: string,
  customerId?: string | null
): Promise<{ startTime: string; endTime: string }> {
  const dayStart = startOfDay(date);
  const duration = durationMinutes(startTime, endTime);

  const shifts = await prisma.cleaningShift.findMany({
    where: { cleanerId: targetCleanerId, date: dayStart, status: "ACTIVE" },
    orderBy: { startTime: "asc" },
  });

  if (shifts.length === 0) {
    return { startTime, endTime };
  }

  const trySlot = async (fromCustomerId: string | null, slotStart: string) => {
    const travel =
      customerId && fromCustomerId
        ? await getTravelMinutes(fromCustomerId, customerId)
        : 0;
    const startMin = timeToMinutes(slotStart) + travel;
    const endMin = startMin + duration;
    return {
      startTime: minutesToTime(startMin),
      endTime: minutesToTime(endMin),
      endMin,
    };
  };

  for (let i = 0; i < shifts.length; i++) {
    const prev = shifts[i];
    const next = shifts[i + 1];
  const candidate = await trySlot(prev.customerId, prev.endTime);
    if (!next) {
      return {
        startTime: candidate.startTime,
        endTime: candidate.endTime,
      };
    }
    const nextStart = timeToMinutes(next.startTime);
    const travelToNext =
      customerId && next.customerId
        ? await getTravelMinutes(customerId, next.customerId)
        : 15;
    const neededEnd = nextStart - travelToNext;
    if (candidate.endMin <= neededEnd) {
      return {
        startTime: candidate.startTime,
        endTime: candidate.endTime,
      };
    }
  }

  const last = shifts[shifts.length - 1];
  const lastSlot = await trySlot(last.customerId, last.endTime);
  return { startTime: lastSlot.startTime, endTime: lastSlot.endTime };
}