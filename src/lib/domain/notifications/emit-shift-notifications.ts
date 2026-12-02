import {
  detectChangeReason,
  type ShiftSnapshot,
} from "./change-detection";
import { recordShiftChange } from "./record-shift-change";
import { prisma } from "@/lib/db";
import { ShiftChangeType } from "@prisma/client";

export async function emitShiftNotifications(
  shiftId: string,
  before: ShiftSnapshot,
  after: ShiftSnapshot,
  changeType: ShiftChangeType,
  extraPayload?: object
): Promise<void> {
  const shift = await prisma.cleaningShift.findUnique({
    where: { id: shiftId },
    select: { placement: true },
  });
  if (shift?.placement === "HOLD") return;

  const reason = detectChangeReason(before, after, "UPDATE");
  if (reason === "none") return;

  await recordShiftChange(shiftId, changeType, reason, {
    ...extraPayload,
    before,
    after,
  });
}

export async function snapshotShiftsForCleaner(
  cleanerId: string,
  date: Date
): Promise<Map<string, ShiftSnapshot>> {
  const shifts = await prisma.cleaningShift.findMany({
    where: { cleanerId, date, status: "ACTIVE" },
  });
  const map = new Map<string, ShiftSnapshot>();
  for (const s of shifts) {
    map.set(s.id, {
      customerId: s.customerId ?? "",
      cleanerId: s.cleanerId,
      startTime: s.startTime,
      endTime: s.endTime,
      type: s.type,
    });
  }
  return map;
}

export async function emitNotificationsForRipple(
  cleanerId: string,
  date: Date,
  beforeMap: Map<string, ShiftSnapshot>,
  excludeShiftIds: string[] = []
): Promise<void> {
  const afterShifts = await prisma.cleaningShift.findMany({
    where: { cleanerId, date, status: "ACTIVE" },
  });

  for (const shift of afterShifts) {
    if (shift.placement === "HOLD") continue;
    if (excludeShiftIds.includes(shift.id)) continue;
    const before = beforeMap.get(shift.id);
    if (!before) continue;

    const after: ShiftSnapshot = {
      customerId: shift.customerId ?? "",
      cleanerId: shift.cleanerId,
      startTime: shift.startTime,
      endTime: shift.endTime,
      type: shift.type,
    };

    await emitShiftNotifications(shift.id, before, after, "UPDATE");
  }
}