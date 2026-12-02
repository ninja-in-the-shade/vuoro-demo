"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { DEMO_DATE } from "@/lib/demo-date";
import { cascadeFromBlock } from "@/lib/domain/schedule/cascade-day";
import { rebuildBlocksForCleanerDay } from "@/lib/domain/schedule/rebuild-blocks";
import { validateDayBlocks } from "@/lib/domain/schedule/validate-day";
import { BlockType } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { startOfDay } from "date-fns";

export async function updateBlockTimesAction(
  blockId: string,
  startTime: string,
  endTime: string,
  plannerOverride?: boolean
): Promise<{ ok: boolean; errors?: string[]; warnings?: string[] }> {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false, errors: ["Ei oikeuksia"] };
  }

  try {
    const block = await prisma.scheduleBlock.findUnique({ where: { id: blockId } });
    if (block?.blockSource === "MANUAL") {
      await prisma.scheduleBlock.update({
        where: { id: blockId },
        data: { startTime, endTime },
      });
      if (block.blockType === "LUNCH") {
        await prisma.cleanerDayPlan.upsert({
          where: {
            cleanerId_date: { cleanerId: block.cleanerId, date: block.date },
          },
          create: {
            cleanerId: block.cleanerId,
            date: block.date,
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
      revalidatePath("/planner");
      revalidatePath("/cleaner");
      return { ok: true, warnings: [] };
    }

    const { warnings, blocked } = await cascadeFromBlock(
      blockId,
      { startTime, endTime },
      plannerOverride
    );
    if (blocked) {
      return {
        ok: false,
        errors: [
          "Tallennus estetty: päällekkäiset ajat. Käytä ohitusta vuoron lomakkeella tai korjaa aikoja.",
        ],
        warnings,
      };
    }
    revalidatePath("/planner");
    revalidatePath("/cleaner");
    return { ok: true, warnings };
  } catch (e) {
    return {
      ok: false,
      errors: [e instanceof Error ? e.message : "Virhe tallennuksessa"],
    };
  }
}

export async function createManualBlockAction(
  cleanerId: string,
  blockType: "LUNCH",
  startTime: string,
  endTime: string
): Promise<{ ok: boolean; errors?: string[] }> {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false, errors: ["Ei oikeuksia"] };
  }

  const dayStart = startOfDay(DEMO_DATE);
  const maxSort = await prisma.scheduleBlock.aggregate({
    where: { cleanerId, date: dayStart },
    _max: { sortOrder: true },
  });
  const sortOrder = (maxSort._max.sortOrder ?? -1) + 1;

  await prisma.scheduleBlock.create({
    data: {
      cleanerId,
      date: dayStart,
      blockType: blockType as BlockType,
      blockSource: "MANUAL",
      startTime,
      endTime,
      sortOrder,
      fromCustomerId: null,
      toCustomerId: null,
    },
  });

  if (blockType === "LUNCH") {
    await prisma.cleanerDayPlan.upsert({
      where: { cleanerId_date: { cleanerId, date: dayStart } },
      create: {
        cleanerId,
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

  revalidatePath("/planner");
  revalidatePath("/cleaner");
  return { ok: true };
}

export async function removeDayBlockAction(
  blockId: string
): Promise<{ ok: boolean; errors?: string[] }> {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false, errors: ["Ei oikeuksia"] };
  }

  const block = await prisma.scheduleBlock.findUnique({ where: { id: blockId } });
  if (!block) return { ok: false, errors: ["Lohkoa ei löydy"] };

  if (block.blockType !== "LUNCH") {
    return { ok: false, errors: ["Lohkoa ei voi poistaa"] };
  }

  const dayStart = startOfDay(block.date);

  if (block.blockSource === "MANUAL") {
    await prisma.scheduleBlock.delete({ where: { id: blockId } });
    const stillManual = await prisma.scheduleBlock.findFirst({
      where: {
        cleanerId: block.cleanerId,
        date: dayStart,
        blockType: "LUNCH",
        blockSource: "MANUAL",
      },
    });
    if (!stillManual) {
      await prisma.cleanerDayPlan.upsert({
        where: { cleanerId_date: { cleanerId: block.cleanerId, date: dayStart } },
        create: {
          cleanerId: block.cleanerId,
          date: dayStart,
          lunchStart: "12:00",
          lunchEnd: "12:30",
          lunchSource: "AUTO",
        },
        update: { lunchSource: "AUTO" },
      });
    }
  } else {
    await prisma.cleanerDayPlan.upsert({
      where: { cleanerId_date: { cleanerId: block.cleanerId, date: dayStart } },
      create: {
        cleanerId: block.cleanerId,
        date: dayStart,
        lunchStart: block.startTime,
        lunchEnd: block.endTime,
        lunchSource: "NONE",
      },
      update: { lunchSource: "NONE" },
    });
  }

  await rebuildBlocksForCleanerDay(block.cleanerId, dayStart);
  revalidatePath("/planner");
  revalidatePath("/cleaner");
  return { ok: true };
}

export async function deleteManualBlockAction(
  blockId: string
): Promise<{ ok: boolean; errors?: string[] }> {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false, errors: ["Ei oikeuksia"] };
  }

  const block = await prisma.scheduleBlock.findUnique({ where: { id: blockId } });
  if (!block || block.blockSource !== "MANUAL") {
    return { ok: false, errors: ["Vain manuaalisia blokkeja voi poistaa täältä."] };
  }

  await prisma.scheduleBlock.delete({ where: { id: blockId } });
  revalidatePath("/planner");
  revalidatePath("/cleaner");
  return { ok: true };
}

export async function validateManualBlock(
  cleanerId: string,
  date: Date
): Promise<string[]> {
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
  return warnings.map((w) => w.message);
}