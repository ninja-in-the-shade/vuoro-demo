import { ShiftType } from "@prisma/client";

export type ShiftSnapshot = {
  customerId: string;
  cleanerId: string;
  startTime: string;
  endTime: string;
  type: ShiftType;
};

export type NotifyAudience = {
  customer: boolean;
  cleaner: boolean;
};

export type ChangeReason =
  | "cancel"
  | "insert"
  | "start_time"
  | "end_time"
  | "cleaner_reassign"
  | "customer_change"
  | "none";

export function detectChangeReason(
  before: ShiftSnapshot | null,
  after: ShiftSnapshot | null,
  mode: "INSERT" | "UPDATE" | "CANCEL"
): ChangeReason {
  if (mode === "CANCEL") return "cancel";
  if (mode === "INSERT") return "insert";
  if (!before || !after) return "none";

  if (
    before.customerId === after.customerId &&
    before.cleanerId === after.cleanerId &&
    before.startTime === after.startTime &&
    before.endTime === after.endTime &&
    before.type === after.type
  ) {
    return "none";
  }

  if (before.cleanerId !== after.cleanerId) return "cleaner_reassign";
  if (before.customerId !== after.customerId) return "customer_change";
  if (before.startTime !== after.startTime) return "start_time";
  if (before.endTime !== after.endTime) return "end_time";

  return "none";
}

export function notifyAudienceForReason(reason: ChangeReason): NotifyAudience {
  switch (reason) {
    case "cancel":
      return { customer: true, cleaner: false };
    case "insert":
      return { customer: true, cleaner: true };
    case "start_time":
      return { customer: true, cleaner: true };
    case "end_time":
      return { customer: false, cleaner: true };
    case "cleaner_reassign":
      return { customer: true, cleaner: true };
    case "customer_change":
      return { customer: false, cleaner: false };
    case "none":
      return { customer: false, cleaner: false };
  }
}