import { prisma } from "@/lib/db";
import { startOfDay } from "date-fns";

export async function getSickCleanerIds(date: Date): Promise<string[]> {
  const day = startOfDay(date);
  const reports = await prisma.sickReport.findMany({
    where: { date: day },
    select: { cleanerId: true },
  });
  return [...new Set(reports.map((r) => r.cleanerId))];
}

export async function isCleanerSickOnDay(
  cleanerId: string,
  date: Date
): Promise<boolean> {
  const day = startOfDay(date);
  const report = await prisma.sickReport.findFirst({
    where: { cleanerId, date: day },
  });
  return !!report;
}

export async function closeSickReportIfResolved(
  cleanerId: string,
  date: Date
): Promise<void> {
  const day = startOfDay(date);
  const report = await prisma.sickReport.findFirst({
    where: { cleanerId, date: day, handled: false },
  });
  if (!report) return;

  const shiftCount = await prisma.cleaningShift.count({
    where: { cleanerId, date: day, status: "ACTIVE" },
  });
  if (shiftCount === 0) {
    await prisma.sickReport.update({
      where: { id: report.id },
      data: { handled: true },
    });
  }
}