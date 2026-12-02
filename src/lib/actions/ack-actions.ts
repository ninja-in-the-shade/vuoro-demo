"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

export async function acknowledgeNotification(notificationId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "CLEANER") {
    return { ok: false, error: "Ei oikeuksia" };
  }

  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
    include: { shiftChange: { include: { shift: true } } },
  });

  if (!notification || notification.shiftChange.shift.cleanerId !== session.user.id) {
    return { ok: false, error: "Ilmoitusta ei löydy" };
  }

  await prisma.notification.update({
    where: { id: notificationId },
    data: { acknowledgedAt: new Date() },
  });

  revalidatePath("/cleaner");
  revalidatePath("/planner");
  revalidatePath("/planner/outbox");
  return { ok: true };
}