"use server";

import { auth } from "@/auth";
import { DEMO_DATE } from "@/lib/demo-date";
import { suggestNextDaySlot } from "@/lib/domain/schedule/suggest-next-day-slot";
import { suggestShiftSlot } from "@/lib/domain/schedule/suggest-shift-slot";
import type { DaySlotType } from "./schedule-actions";

export async function suggestNextDaySlotAction(
  targetCleanerId: string,
  slotType: DaySlotType,
  customerId?: string | null,
  durationMinutes?: number
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false as const, error: "Ei oikeuksia" };
  }

  const slot = await suggestNextDaySlot(targetCleanerId, DEMO_DATE, {
    slotType,
    customerId: customerId ?? undefined,
    durationMinutes,
  });
  return { ok: true as const, ...slot };
}

export async function suggestSlotForCleanerAction(
  targetCleanerId: string,
  startTime: string,
  endTime: string,
  customerId?: string | null
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false as const, error: "Ei oikeuksia" };
  }

  const slot = await suggestShiftSlot(
    targetCleanerId,
    DEMO_DATE,
    startTime,
    endTime,
    customerId ?? undefined
  );
  return { ok: true as const, ...slot };
}