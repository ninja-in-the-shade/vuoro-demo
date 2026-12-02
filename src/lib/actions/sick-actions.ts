"use server";

import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { DEMO_DATE } from "@/lib/demo-date";
import { startOfDay } from "date-fns";
import { revalidatePath } from "next/cache";
import { rebuildBlocksForCleanerDay } from "@/lib/domain/schedule/rebuild-blocks";

export async function reportSick() {
  const session = await auth();
  if (!session?.user || session.user.role !== "CLEANER") {
    return { ok: false, error: "Ei oikeuksia" };
  }

  const day = startOfDay(DEMO_DATE);
  const existing = await prisma.sickReport.findFirst({
    where: { cleanerId: session.user.id, date: day, handled: false },
  });
  if (existing) {
    return { ok: true, alreadyReported: true };
  }

  const report = await prisma.sickReport.create({
    data: { cleanerId: session.user.id, date: day },
  });

  await prisma.notification.updateMany({
    where: {
      recipientType: "CLEANER",
      acknowledgedAt: null,
      shiftChange: {
        shift: { cleanerId: session.user.id, date: day, status: "ACTIVE" },
      },
    },
    data: { acknowledgedAt: new Date() },
  });

  await rebuildBlocksForCleanerDay(session.user.id, day);

  revalidatePath("/planner");
  revalidatePath("/cleaner");
  return { ok: true, alreadyReported: false, reportedAt: report.createdAt.toISOString() };
}

export async function markSickHandled(sickReportId: string) {
  const session = await auth();
  if (!session?.user || session.user.role !== "PLANNER") {
    return { ok: false, error: "Ei oikeuksia" };
  }

  await prisma.sickReport.update({
    where: { id: sickReportId },
    data: { handled: true },
  });

  revalidatePath("/planner");
  return { ok: true };
}