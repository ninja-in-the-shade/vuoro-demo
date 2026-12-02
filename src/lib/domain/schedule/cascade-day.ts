import { prisma } from "@/lib/db";
import { durationMinutes, minutesToTime, timeToMinutes } from "@/lib/time";
import { startOfDay } from "date-fns";
import { validateDayBlocks } from "./validate-day";
import {
  emitNotificationsForRipple,
  snapshotShiftsForCleaner,
} from "../notifications/emit-shift-notifications";

export async function cascadeFromBlock(
  anchorBlockId: string,
  times?: { startTime: string; endTime: string },
  plannerOverride?: boolean,
  options?: { excludeNotifyShiftIds?: string[] }
): Promise<{ warnings: string[]; blocked: boolean }> {
  const anchor = await prisma.scheduleBlock.findUnique({
    where: { id: anchorBlockId },
  });
  if (!anchor) throw new Error("Blokkia ei löydy");

  const dayStart = startOfDay(anchor.date);
  const beforeMap = await snapshotShiftsForCleaner(anchor.cleanerId, dayStart);

  const blocks = (
    await prisma.scheduleBlock.findMany({
      where: { cleanerId: anchor.cleanerId, date: dayStart },
      orderBy: [{ startTime: "asc" }, { sortOrder: "asc" }],
      include: { shift: true },
    })
  ).filter((b) => b.blockType !== "TRAVEL");

  const idx = blocks.findIndex((b) => b.id === anchorBlockId);
  if (idx === -1) throw new Error("Blokkia ei löydy päivältä");

  const startTime = times?.startTime ?? anchor.startTime;
  const endTime = times?.endTime ?? anchor.endTime;

  await prisma.scheduleBlock.update({
    where: { id: anchorBlockId },
    data: { startTime, endTime },
  });

  if (anchor.blockType === "CLEANING" && anchor.shiftId) {
    await prisma.cleaningShift.update({
      where: { id: anchor.shiftId },
      data: { startTime, endTime },
    });
  }

  if (anchor.blockType === "LUNCH") {
    await prisma.cleanerDayPlan.upsert({
      where: {
        cleanerId_date: { cleanerId: anchor.cleanerId, date: dayStart },
      },
      create: {
        cleanerId: anchor.cleanerId,
        date: dayStart,
        lunchStart: startTime,
        lunchEnd: endTime,
        lunchSource: "MANUAL",
      },
      update: {
        lunchStart: startTime,
        lunchEnd: endTime,
        lunchSource: "MANUAL",
      },
    });
  }

  let prevEnd = endTime;
  let prevBlock: {
    blockType: string;
    toCustomerId: string | null;
    fromCustomerId: string | null;
    startTime: string;
    endTime: string;
  } = { ...blocks[idx], startTime, endTime, blockType: anchor.blockType };

  for (let i = idx + 1; i < blocks.length; i++) {
    const block = blocks[i];
    let duration = durationMinutes(block.startTime, block.endTime);

    const newStart = prevEnd;
    const newEnd = minutesToTime(timeToMinutes(newStart) + duration);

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
        where: {
          cleanerId_date: { cleanerId: anchor.cleanerId, date: dayStart },
        },
        create: {
          cleanerId: anchor.cleanerId,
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

    prevEnd = newEnd;
    prevBlock = { ...block, startTime: newStart, endTime: newEnd };
  }

  const updated = await prisma.scheduleBlock.findMany({
    where: { cleanerId: anchor.cleanerId, date: dayStart },
    orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }],
    include: { shift: true },
  });

  const updatedVisible = updated.filter((b) => b.blockType !== "TRAVEL");
  const warningObjs = await validateDayBlocks(
    updatedVisible.map((b) => ({
      id: b.id,
      blockType: b.blockType,
      startTime: b.startTime,
      endTime: b.endTime,
      fromCustomerId: b.fromCustomerId,
      toCustomerId: b.toCustomerId,
      shiftId: b.shiftId,
      sortOrder: b.sortOrder,
      shift: b.shift
        ? { placement: b.shift.placement, customerId: b.shift.customerId }
        : null,
    }))
  );

  const messages = warningObjs.map((w) => w.message);
  const blocked =
    !plannerOverride && warningObjs.some((w) => w.code === "OVERLAP");

  if (!blocked) {
    await emitNotificationsForRipple(
      anchor.cleanerId,
      dayStart,
      beforeMap,
      options?.excludeNotifyShiftIds ?? []
    );
  }

  return { warnings: messages, blocked };
}

export async function findCleaningBlockId(shiftId: string): Promise<string | null> {
  const block = await prisma.scheduleBlock.findFirst({
    where: { shiftId, blockType: "CLEANING" },
  });
  return block?.id ?? null;
}