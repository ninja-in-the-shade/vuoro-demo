import { prisma } from "@/lib/db";
import { RecipientType, ShiftChangeType } from "@prisma/client";
import { format, startOfDay } from "date-fns";
import { fi } from "date-fns/locale";
import { buildNotificationBodies } from "./builder";
import { notifyAudienceForReason, type ChangeReason } from "./change-detection";
import { cleanersReadyForNotify } from "../schedule/day-notify-ready";

export type SendPendingResult =
  | { ok: true; sentCount: number }
  | { ok: false; error: string };

function parseReason(payload: string): ChangeReason {
  try {
    const p = JSON.parse(payload) as { notifyReason?: ChangeReason };
    return p.notifyReason ?? "none";
  } catch {
    return "none";
  }
}

function parseFromCleanerId(payload: string): string | undefined {
  try {
    const p = JSON.parse(payload) as { fromCleanerId?: string };
    return p.fromCleanerId;
  } catch {
    return undefined;
  }
}

async function affectedCleanerIds(
  shiftCleanerId: string,
  payload: string
): Promise<string[]> {
  const ids = new Set<string>([shiftCleanerId]);
  const from = parseFromCleanerId(payload);
  if (from) ids.add(from);
  return [...ids];
}

async function closeIfComplete(shiftChangeId: string) {
  const row = await prisma.shiftChange.findUnique({ where: { id: shiftChangeId } });
  if (!row) return;
  const reason = parseReason(row.payload);
  const audience = notifyAudienceForReason(reason);
  const customerDone = !audience.customer || row.customerNotifiedAt;
  const cleanerDone = !audience.cleaner || row.cleanerNotifiedAt;
  if (customerDone && cleanerDone) {
    await prisma.shiftChange.update({
      where: { id: shiftChangeId },
      data: { deliveredAt: new Date() },
    });
  }
}

export async function sendShiftChangeAudience(
  shiftChangeId: string,
  audience: RecipientType
): Promise<SendPendingResult> {
  const row = await prisma.shiftChange.findUnique({
    where: { id: shiftChangeId },
    include: { shift: { include: { customer: true, cleaner: true } } },
  });
  if (!row) {
    return { ok: false, error: "Muutosta ei löydy" };
  }

  const reason = parseReason(row.payload);
  if (reason === "none") {
    await prisma.shiftChange.update({
      where: { id: shiftChangeId },
      data: { deliveredAt: new Date() },
    });
    return { ok: true, sentCount: 0 };
  }

  const rules = notifyAudienceForReason(reason);
  if (audience === "CUSTOMER" && !rules.customer) {
    return { ok: false, error: "Asiakkaalle ei lähetetä tätä muutosta." };
  }
  if (audience === "CLEANER" && !rules.cleaner) {
    return { ok: false, error: "Siivoojalle ei lähetetä tätä muutosta." };
  }

  if (audience === "CUSTOMER" && row.customerNotifiedAt) {
    return { ok: true, sentCount: 0 };
  }
  if (audience === "CLEANER" && row.cleanerNotifiedAt) {
    return { ok: true, sentCount: 0 };
  }

  const shift = row.shift;
  if (shift.placement === "HOLD" || !shift.customer) {
    await prisma.shiftChange.update({
      where: { id: shiftChangeId },
      data: {
        customerNotifiedAt: rules.customer ? new Date() : row.customerNotifiedAt,
        cleanerNotifiedAt: rules.cleaner ? new Date() : row.cleanerNotifiedAt,
        deliveredAt: new Date(),
      },
    });
    return { ok: true, sentCount: 0 };
  }

  const cleanerIds = await affectedCleanerIds(shift.cleanerId, row.payload);
  if (!(await cleanersReadyForNotify(cleanerIds, shift.date))) {
    return {
      ok: false,
      error:
        "Ilmoitusta ei voi lähettää: korjaa päällekkäisyydet ja siirtymät ensin.",
    };
  }

  const dateLabel = format(shift.date, "d.M.yyyy", { locale: fi });
  const bodies = buildNotificationBodies(
    row.type as ShiftChangeType,
    reason,
    {
      dateLabel,
      startTime: shift.startTime,
      endTime: shift.endTime,
      customer: {
        name: shift.customer.name,
        preferredChannel: shift.customer.preferredChannel,
      },
      cleaner: { name: shift.cleaner.name, email: shift.cleaner.email },
    },
    {
      notifyCustomer: audience === "CUSTOMER",
      notifyCleaner: audience === "CLEANER",
    }
  );

  if (bodies.length > 0) {
    await prisma.notification.createMany({
      data: bodies.map((b) => ({
        shiftChangeId: row.id,
        recipientType: b.recipientType,
        channel: b.channel,
        body: b.body,
        status: "SENT",
      })),
    });
  }

  await prisma.shiftChange.update({
    where: { id: shiftChangeId },
    data:
      audience === "CUSTOMER"
        ? { customerNotifiedAt: new Date() }
        : { cleanerNotifiedAt: new Date() },
  });
  await closeIfComplete(shiftChangeId);

  return { ok: true, sentCount: bodies.length };
}

export async function sendAllAudiencesForShiftChange(
  shiftChangeId: string
): Promise<SendPendingResult> {
  const row = await prisma.shiftChange.findUnique({ where: { id: shiftChangeId } });
  if (!row) return { ok: false, error: "Muutosta ei löydy" };

  const reason = parseReason(row.payload);
  const rules = notifyAudienceForReason(reason);
  let sentCount = 0;

  if (rules.customer && !row.customerNotifiedAt) {
    const res = await sendShiftChangeAudience(shiftChangeId, "CUSTOMER");
    if (!res.ok) return res;
    sentCount += res.sentCount;
  }
  if (rules.cleaner && !row.cleanerNotifiedAt) {
    const res = await sendShiftChangeAudience(shiftChangeId, "CLEANER");
    if (!res.ok) return res;
    sentCount += res.sentCount;
  }

  return { ok: true, sentCount };
}

export async function sendPendingNotificationsForCleaner(
  cleanerId: string,
  date: Date
): Promise<SendPendingResult> {
  const dayStart = startOfDay(date);
  const pending = await prisma.shiftChange.findMany({
    where: {
      shift: { cleanerId, date: dayStart },
      OR: [
        { customerNotifiedAt: null, deliveredAt: null },
        { cleanerNotifiedAt: null, deliveredAt: null },
      ],
    },
    select: { id: true },
  });

  let sentCount = 0;
  for (const row of pending) {
    const res = await sendAllAudiencesForShiftChange(row.id);
    if (!res.ok) return res;
    sentCount += res.sentCount;
  }
  return { ok: true, sentCount };
}