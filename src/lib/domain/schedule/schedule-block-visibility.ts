import type { ShiftStatus } from "@prisma/client";

/** Include block in day validation and planner warnings (excludes cancelled / orphan shift rows). */
export function scheduleBlockVisibleForValidation(block: {
  shiftId: string | null;
  shift?: { status: ShiftStatus } | null;
}): boolean {
  if (block.shiftId && (!block.shift || block.shift.status !== "ACTIVE")) {
    return false;
  }
  return true;
}