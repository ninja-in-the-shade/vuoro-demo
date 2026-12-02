"use server";

import { auth } from "@/auth";
import { applyScheduleChange, ApplyChangeInput } from "@/lib/domain/schedule/apply-change";
import { createManualBlockAction } from "@/lib/actions/block-actions";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { ShiftPlacement, ShiftType } from "@prisma/client";
import { DEMO_DATE } from "@/lib/demo-date";
import { packDayFromOrder } from "@/lib/domain/schedule/pack-day-from-order";
import { startOfDay } from "date-fns";

export type DaySlotType = "CLEANING" | "HOLD" | "LUNCH";

export async function submitVuoroAction(
  formData: FormData
): Promise<{ ok: boolean; errors?: string[]; warnings?: string[] }> {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false, errors: ["Ei oikeuksia"] };
  }

  const shiftId = formData.get("shiftId") as string | null;
  const blockId = formData.get("blockId") as string | null;
  const cleanerId = formData.get("cleanerId") as string;
  const startTime = formData.get("startTime") as string;
  const endTime = formData.get("endTime") as string;
  const shiftType = (formData.get("shiftType") as ShiftType) || "HOURLY";
  const slotType = (formData.get("slotType") as DaySlotType) || "CLEANING";
  const placement: ShiftPlacement =
    slotType === "HOLD" ? "HOLD" : "CLEANING";
  const customerIdRaw = formData.get("customerId") as string | null;
  const plannerOverride = formData.get("plannerOverride") === "on";
  const action = formData.get("action") as string;

  if (action === "cancel" && shiftId) {
    const result = await applyScheduleChange({
      type: "CANCEL",
      shiftId,
      plannerOverride,
    });
    revalidatePath("/planner");
    revalidatePath("/planner/outbox");
    revalidatePath("/cleaner");
    return result.ok
      ? { ok: true, warnings: result.warnings }
      : { ok: false, errors: result.errors, warnings: result.warnings };
  }

  if (action === "deleteBlock" && blockId) {
    const block = await prisma.scheduleBlock.findUnique({ where: { id: blockId } });
    if (!block || block.blockSource !== "MANUAL") {
      return { ok: false, errors: ["Lohkoa ei voi poistaa"] };
    }
    await prisma.scheduleBlock.delete({ where: { id: blockId } });
    revalidatePath("/planner");
    revalidatePath("/cleaner");
    return { ok: true };
  }

  if (slotType === "LUNCH") {
    if (blockId) {
      await prisma.scheduleBlock.update({
        where: { id: blockId },
        data: { startTime, endTime },
      });
      if (slotType === "LUNCH") {
        const block = await prisma.scheduleBlock.findUnique({ where: { id: blockId } });
        if (block) {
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
      }
    } else {
      const res = await createManualBlockAction(
        cleanerId,
        slotType,
        startTime,
        endTime
      );
      if (!res.ok) return { ok: false, errors: res.errors };
    }
    revalidatePath("/planner");
    revalidatePath("/cleaner");
    return { ok: true, warnings: [] };
  }

  let input: ApplyChangeInput;
  if (shiftId) {
    input = {
      type: "UPDATE_CLEANING",
      shiftId,
      customerId: placement === "HOLD" ? null : customerIdRaw,
      cleanerId,
      date: DEMO_DATE,
      startTime,
      endTime,
      shiftType,
      placement,
      plannerOverride,
    };
  } else if (placement === "HOLD") {
    input = {
      type: "INSERT_HOLD",
      cleanerId,
      date: DEMO_DATE,
      startTime,
      endTime,
      shiftType,
      plannerOverride,
    };
  } else {
    if (!customerIdRaw) {
      return { ok: false, errors: ["Valitse asiakas"] };
    }
    input = {
      type: "INSERT_CLEANING",
      customerId: customerIdRaw,
      cleanerId,
      date: DEMO_DATE,
      startTime,
      endTime,
      shiftType,
      placement: "CLEANING",
      plannerOverride,
    };
  }

  const result = await applyScheduleChange(input);
  revalidatePath("/planner");
  revalidatePath("/planner/outbox");
  revalidatePath("/cleaner");

  if (result.ok) {
    return { ok: true, warnings: result.warnings };
  }
  return { ok: false, errors: result.errors, warnings: result.warnings };
}

export async function reorderDayBlocksAction(
  cleanerId: string,
  orderedBlockIds: string[],
  plannerOverride?: boolean
): Promise<{ ok: boolean; errors?: string[]; warnings?: string[] }> {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false, errors: ["Ei oikeuksia"] };
  }

  const result = await packDayFromOrder(
    cleanerId,
    startOfDay(DEMO_DATE),
    orderedBlockIds,
    { plannerOverride }
  );

  revalidatePath("/planner");
  revalidatePath("/planner/outbox");
  revalidatePath("/cleaner");

  return result;
}