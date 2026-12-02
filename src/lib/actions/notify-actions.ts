"use server";

import { auth } from "@/auth";
import { DEMO_DATE } from "@/lib/demo-date";
import {
  sendAllAudiencesForShiftChange,
  sendPendingNotificationsForCleaner,
  sendShiftChangeAudience,
} from "@/lib/domain/notifications/send-pending-notifications";
import { notifyAudienceForReason, type ChangeReason } from "@/lib/domain/notifications/change-detection";
import { revalidatePath } from "next/cache";
import { RecipientType } from "@prisma/client";

function parseReason(payload: string): ChangeReason {
  try {
    const p = JSON.parse(payload) as { notifyReason?: ChangeReason };
    return p.notifyReason ?? "none";
  } catch {
    return "none";
  }
}

export async function sendShiftChangeAudienceAction(
  shiftChangeId: string,
  audience: RecipientType
) {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false as const, error: "Ei oikeuksia" };
  }

  const result = await sendShiftChangeAudience(shiftChangeId, audience);
  if (!result.ok) return { ok: false as const, error: result.error };

  revalidatePath("/planner");
  revalidatePath("/planner/outbox");
  revalidatePath("/cleaner");
  return { ok: true as const, sentCount: result.sentCount };
}

export async function sendAllForShiftChangeAction(shiftChangeId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false as const, error: "Ei oikeuksia" };
  }

  const result = await sendAllAudiencesForShiftChange(shiftChangeId);
  if (!result.ok) return { ok: false as const, error: result.error };

  revalidatePath("/planner");
  revalidatePath("/planner/outbox");
  revalidatePath("/cleaner");
  return { ok: true as const, sentCount: result.sentCount };
}

export async function sendPendingNotificationsAction(cleanerId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false as const, error: "Ei oikeuksia" };
  }

  const result = await sendPendingNotificationsForCleaner(cleanerId, DEMO_DATE);
  if (!result.ok) return { ok: false as const, error: result.error };

  revalidatePath("/planner");
  revalidatePath("/planner/outbox");
  revalidatePath("/cleaner");
  return { ok: true as const, sentCount: result.sentCount };
}
