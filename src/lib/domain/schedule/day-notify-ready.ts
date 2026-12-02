import { prisma } from "@/lib/db";
import { startOfDay } from "date-fns";
import { validateDayBlocks } from "./validate-day";

export async function dayIsNotifyReady(
  cleanerId: string,
  date: Date
): Promise<boolean> {
  const dayStart = startOfDay(date);
  const blocks = await prisma.scheduleBlock.findMany({
    where: { cleanerId, date: dayStart },
    orderBy: { startTime: "asc" },
  });
  const warnings = await validateDayBlocks(
    blocks.map((b) => ({
      id: b.id,
      blockType: b.blockType,
      startTime: b.startTime,
      endTime: b.endTime,
      fromCustomerId: b.fromCustomerId,
      toCustomerId: b.toCustomerId,
      shiftId: b.shiftId,
    }))
  );
  return !warnings.some((w) => w.code === "OVERLAP" || w.code === "SHORT_TRAVEL");
}

export async function cleanersReadyForNotify(
  cleanerIds: string[],
  date: Date
): Promise<boolean> {
  for (const id of [...new Set(cleanerIds)]) {
    if (!(await dayIsNotifyReady(id, date))) return false;
  }
  return true;
}