import { prisma } from "@/lib/db";
import { ShiftChangeType, ShiftPlacement } from "@prisma/client";
import type { ChangeReason } from "./change-detection";
import { startOfDay } from "date-fns";

/** Remove unsent shiftChange rows for this vuoro (both audiences still pending). */
export async function shiftHadOutboundNotification(
  shiftId: string
): Promise<boolean> {
  const row = await prisma.shiftChange.findFirst({
    where: {
      shiftId,
      OR: [
        { customerNotifiedAt: { not: null } },
        { cleanerNotifiedAt: { not: null } },
      ],
    },
    select: { id: true },
  });
  return row != null;
}

export async function shiftHadReassignHistory(shiftId: string): Promise<boolean> {
  const row = await prisma.shiftChange.findFirst({
    where: { shiftId, type: "REASSIGN" },
    select: { id: true },
  });
  return row != null;
}

export async function shouldRecordCancelNotification(
  shiftId: string,
  shift: {
    placement: ShiftPlacement;
    customerId: string | null;
  }
): Promise<boolean> {
  if (shift.placement === "HOLD" || !shift.customerId) return false;
  const hadOutbound = await shiftHadOutboundNotification(shiftId);
  const hadReassign = await shiftHadReassignHistory(shiftId);
  return hadOutbound || hadReassign;
}

export async function findMatchingCancelledShiftIds(
  cleanerId: string,
  date: Date,
  customerId: string,
  startTime: string,
  endTime: string
): Promise<string[]> {
  const dayStart = startOfDay(date);
  const rows = await prisma.cleaningShift.findMany({
    where: {
      cleanerId,
      date: dayStart,
      status: "CANCELLED",
      customerId,
      startTime,
      endTime,
    },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}

export async function clearUndeliveredShiftChanges(
  shiftId: string
): Promise<void> {
  await prisma.shiftChange.deleteMany({
    where: {
      shiftId,
      deliveredAt: null,
      customerNotifiedAt: null,
      cleanerNotifiedAt: null,
    },
  });
}

export async function recordShiftChange(
  shiftId: string,
  changeType: ShiftChangeType,
  reason: ChangeReason,
  payload: object
): Promise<string> {
  await clearUndeliveredShiftChanges(shiftId);

  const change = await prisma.shiftChange.create({
    data: {
      shiftId,
      type: changeType,
      payload: JSON.stringify({ ...payload, notifyReason: reason }),
      deliveredAt: null,
    },
  });
  return change.id;
}