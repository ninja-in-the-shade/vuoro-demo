import { prisma } from "@/lib/db";
import { DEMO_DATE } from "@/lib/demo-date";
import { startOfDay } from "date-fns";
import { validateDayBlocks } from "@/lib/domain/schedule/validate-day";
import {
  customerIdForBlock,
  travelMinutesBeforeBlock,
} from "@/lib/domain/schedule/timeline-helpers";
import { scheduleBlockVisibleForValidation } from "@/lib/domain/schedule/schedule-block-visibility";
import { durationMinutes } from "@/lib/time";
import { getWorkDayStart } from "@/lib/domain/schedule/day-anchor";
import { suggestNextDaySlot } from "@/lib/domain/schedule/suggest-next-day-slot";
import type { DayWarning } from "@/lib/domain/schedule/validate-day";
import { getSickCleanerIds } from "@/lib/domain/sick";
import {
  notifyAudienceForReason,
  type ChangeReason,
} from "@/lib/domain/notifications/change-detection";

function parseNotifyReason(payload: string): ChangeReason {
  try {
    const p = JSON.parse(payload) as { notifyReason?: ChangeReason };
    return p.notifyReason ?? "none";
  } catch {
    return "none";
  }
}

export function shiftChangeHasPendingAudience(row: {
  payload: string;
  customerNotifiedAt: Date | null;
  cleanerNotifiedAt: Date | null;
  deliveredAt: Date | null;
}): boolean {
  if (row.deliveredAt) return false;
  const reason = parseNotifyReason(row.payload);
  const aud = notifyAudienceForReason(reason);
  return (
    (aud.customer && !row.customerNotifiedAt) ||
    (aud.cleaner && !row.cleanerNotifiedAt)
  );
}

export async function getCleaners() {
  return prisma.user.findMany({
    where: { role: "CLEANER" },
    orderBy: { name: "asc" },
  });
}

export async function getAssignableCleaners(day = DEMO_DATE) {
  const d = startOfDay(day);
  const sickIds = new Set(await getSickCleanerIds(d));
  const cleaners = await getCleaners();
  return cleaners.filter((c) => !sickIds.has(c.id));
}

export async function getCustomers() {
  return prisma.customer.findMany({ orderBy: { name: "asc" } });
}

export async function getPendingNotificationCount(cleanerId: string, day = DEMO_DATE) {
  const pending = await getPendingShiftChanges(day);
  return pending.filter((r) => r.shift.cleanerId === cleanerId).length;
}

export async function getGlobalPendingNotificationCount(day = DEMO_DATE) {
  return (await getPendingShiftChanges(day)).length;
}

function dedupeLatestShiftChanges<T extends { shiftId: string; createdAt: Date }>(
  rows: T[]
): T[] {
  const byShift = new Map<string, T>();
  for (const row of rows) {
    const existing = byShift.get(row.shiftId);
    if (!existing || row.createdAt > existing.createdAt) {
      byShift.set(row.shiftId, row);
    }
  }
  return [...byShift.values()].sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );
}

export async function getPendingShiftChanges(day = DEMO_DATE) {
  const d = startOfDay(day);
  const rows = await prisma.shiftChange.findMany({
    where: { shift: { date: d } },
    include: {
      shift: { include: { customer: true, cleaner: true } },
    },
    orderBy: { createdAt: "desc" },
  });
  const pending = rows
    .filter(
      (row) =>
        row.shift.placement !== "HOLD" &&
        shiftChangeHasPendingAudience(row)
    )
    .map((row) => ({
      ...row,
      notifyReason: parseNotifyReason(row.payload),
      audience: notifyAudienceForReason(parseNotifyReason(row.payload)),
    }));
  return dedupeLatestShiftChanges(pending);
}

export async function getPlannerDay(cleanerId?: string) {
  const day = startOfDay(DEMO_DATE);
  const cleaners = await getCleaners();
  const selectedId = cleanerId ?? cleaners[0]?.id;
  const sickIds = new Set(await getSickCleanerIds(day));

  if (!selectedId) {
    return {
      cleaners,
      day,
      blocks: [],
      travelHintMinutes: {},
      travelHintShort: {},
      shifts: [],
      warnings: [],
      warningObjs: [] as DayWarning[],
      pendingAckShiftIds: [] as string[],
      awaitingSendShiftIds: [] as string[],
      selectedIsSick: false,
      sickToday: false,
      sickUnresolved: false,
      pendingNotificationCount: 0,
      dayAnchorStart: "08:00",
      suggestedSlot: { startTime: "08:00", endTime: "10:00" },
    };
  }

  const sickReportForSelected = await prisma.sickReport.findFirst({
    where: { cleanerId: selectedId, date: day },
  });
  const sickShiftCount = await prisma.cleaningShift.count({
    where: { cleanerId: selectedId, date: day, status: "ACTIVE" },
  });
  const sickToday = !!sickReportForSelected;
  const sickUnresolved =
    !!sickReportForSelected &&
    !sickReportForSelected.handled &&
    sickShiftCount > 0;

  const hideSchedule = sickToday && sickUnresolved;

  const rawBlocks = hideSchedule
    ? []
    : await prisma.scheduleBlock.findMany({
        where: { cleanerId: selectedId, date: day },
        orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }],
        include: {
          shift: {
            include: { customer: true, cleaner: true },
          },
        },
      });

  const blocks = rawBlocks.filter(
    (b) => b.blockType !== "TRAVEL" && scheduleBlockVisibleForValidation(b)
  );

  const travelHintMinutes: Record<string, number> = {};
  const travelHintShort: Record<string, boolean> = {};
  if (blocks.length > 0) {
    const refs = blocks.map((b) => ({
      id: b.id,
      blockType: b.blockType,
      startTime: b.startTime,
      endTime: b.endTime,
      fromCustomerId: b.fromCustomerId,
      toCustomerId: b.toCustomerId,
      shift: b.shift
        ? { placement: b.shift.placement, customerId: b.shift.customerId }
        : null,
    }));
    for (let i = 0; i < refs.length; i++) {
      const m = await travelMinutesBeforeBlock(refs, i);
      if (m != null) {
        travelHintMinutes[refs[i].id] = m;
        let lastRealEnd: string | null = null;
        for (let j = i - 1; j >= 0; j--) {
          if (customerIdForBlock(refs[j])) {
            lastRealEnd = refs[j].endTime;
            break;
          }
        }
        if (lastRealEnd) {
          const gap = durationMinutes(lastRealEnd, refs[i].startTime);
          if (gap < m) travelHintShort[refs[i].id] = true;
        }
      }
    }
  }

  const shifts = hideSchedule
    ? []
    : await prisma.cleaningShift.findMany({
    where: { cleanerId: selectedId, date: day, status: "ACTIVE" },
    include: { customer: true, cleaner: true },
    orderBy: { startTime: "asc" },
  });

  const warningObjs: DayWarning[] = hideSchedule
    ? []
    : await validateDayBlocks(
        blocks.map((b) => ({
          id: b.id,
          blockType: b.blockType,
          startTime: b.startTime,
          endTime: b.endTime,
          fromCustomerId: b.fromCustomerId,
          toCustomerId: b.toCustomerId,
          shiftId: b.shiftId,
          sortOrder: b.sortOrder,
          shift: b.shift
            ? { placement: b.shift.placement, customerId: b.shift.customerId }
            : null,
        }))
      );
  const warnings = warningObjs.map((w) => w.message);

  const pendingAckRows = await prisma.notification.findMany({
    where: {
      recipientType: "CLEANER",
      acknowledgedAt: null,
      shiftChange: {
        shift: { cleanerId: selectedId, date: day, status: "ACTIVE" },
      },
    },
    select: { shiftChange: { select: { shiftId: true } } },
  });

  const pendingAckShiftIds = hideSchedule
    ? []
    : [
        ...new Set(pendingAckRows.map((n) => n.shiftChange.shiftId)),
      ];

  const pendingChanges = hideSchedule ? [] : await getPendingShiftChanges(day);
  const awaitingSendShiftIds = pendingChanges
    .filter(
      (row) =>
        row.shift.cleanerId === selectedId &&
        row.audience.cleaner &&
        !row.cleanerNotifiedAt
    )
    .map((row) => row.shiftId);

  const pendingNotificationCount = await getPendingNotificationCount(
    selectedId,
    day
  );

  const dayAnchorStart = await getWorkDayStart(selectedId, day);
  const firstCustomer = await prisma.customer.findFirst({
    orderBy: { name: "asc" },
    select: { id: true },
  });
  const suggestedSlot = await suggestNextDaySlot(selectedId, day, {
    slotType: "CLEANING",
    customerId: firstCustomer?.id ?? null,
    durationMinutes: 120,
  });

  return {
    cleaners,
    selectedId,
    day,
    blocks,
    travelHintMinutes,
    travelHintShort,
    shifts,
    warnings,
    warningObjs,
    pendingAckShiftIds,
    awaitingSendShiftIds,
    selectedIsSick: hideSchedule,
    sickToday,
    sickUnresolved,
    pendingNotificationCount,
    dayAnchorStart,
    suggestedSlot,
  };
}

export async function getShiftById(shiftId: string) {
  return prisma.cleaningShift.findUnique({
    where: { id: shiftId },
    include: { customer: true, cleaner: true },
  });
}

export async function getCleanerDay(cleanerId: string) {
  const day = startOfDay(DEMO_DATE);
  const allBlocks = await prisma.scheduleBlock.findMany({
    where: { cleanerId, date: day, blockType: { not: "TRAVEL" } },
    orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }],
    include: {
      shift: { include: { customer: true } },
    },
  });
  const blocks = allBlocks;

  const pendingNotifications = await prisma.notification.findMany({
    where: {
      recipientType: "CLEANER",
      acknowledgedAt: null,
      shiftChange: {
        shift: { cleanerId, date: day },
      },
    },
    include: {
      shiftChange: { include: { shift: { include: { customer: true } } } },
    },
    orderBy: { createdAt: "desc" },
  });

  const sickReport = await prisma.sickReport.findFirst({
    where: { cleanerId, date: day },
    orderBy: { createdAt: "desc" },
  });

  const pendingNotificationsFiltered = sickReport
    ? []
    : pendingNotifications;

  const notificationHistoryToday = await prisma.notification.count({
    where: {
      recipientType: "CLEANER",
      shiftChange: { shift: { cleanerId, date: day } },
    },
  });

  const reassignChanges = await prisma.shiftChange.findMany({
    where: { type: "REASSIGN" },
    include: {
      shift: { include: { customer: true, cleaner: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const transferredShifts = (
    await Promise.all(
      reassignChanges.map(async (c) => {
        if (c.shift.date.getTime() !== day.getTime()) return null;
        try {
          const payload = JSON.parse(c.payload) as { fromCleanerId?: string };
          if (payload.fromCleanerId !== cleanerId) return null;
        } catch {
          return null;
        }
        const acked = await prisma.notification.findFirst({
          where: {
            shiftChangeId: c.id,
            recipientType: "CLEANER",
            acknowledgedAt: { not: null },
          },
        });
        return acked ? c : null;
      })
    )
  ).filter((c): c is (typeof reassignChanges)[number] => c !== null);

  return {
    day,
    blocks,
    pendingNotifications: pendingNotificationsFiltered,
    sickReport,
    notificationHistoryToday,
    transferredShifts,
  };
}

export async function getOutbox() {
  return prisma.notification.findMany({
    include: {
      shiftChange: {
        include: {
          shift: { include: { customer: true, cleaner: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function getNotificationByToken(token: string) {
  return prisma.notification.findUnique({
    where: { previewToken: token },
    include: {
      shiftChange: {
        include: {
          shift: { include: { customer: true, cleaner: true } },
        },
      },
    },
  });
}

export async function getOpenSickReports() {
  const day = startOfDay(DEMO_DATE);
  const reports = await prisma.sickReport.findMany({
    where: { handled: false, date: day },
    include: { cleaner: true },
    orderBy: { createdAt: "desc" },
  });

  const rows = await Promise.all(
    reports.map(async (r) => {
      const shifts = await prisma.cleaningShift.findMany({
        where: { cleanerId: r.cleanerId, date: day, status: "ACTIVE" },
        include: { customer: true, cleaner: true },
        orderBy: { startTime: "asc" },
      });
      return { ...r, shifts };
    })
  );
  return rows.filter((r) => r.shifts.length > 0);
}