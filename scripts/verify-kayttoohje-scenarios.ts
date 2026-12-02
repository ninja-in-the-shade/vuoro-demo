/**
 * Smoke-checks KAYTTOOHJE S1–S6 against domain + query layer (no browser).
 * Run: set -a && source .env && set +a && npx tsx scripts/verify-kayttoohje-scenarios.ts
 */
import { startOfDay } from "date-fns";
import { DEMO_DATE } from "@/lib/demo-date";
import { seedDemoDatabase } from "@/lib/demo/seed-database";
import { applyScheduleChange } from "@/lib/domain/schedule/apply-change";
import {
  orderedBlockIdsForDay,
  packDayFromOrder,
} from "@/lib/domain/schedule/pack-day-from-order";
import { getPlannerDay, getCleanerDay, getOpenSickReports } from "@/lib/queries";
import { getPendingShiftChanges } from "@/lib/queries";
import { prisma } from "@/lib/db";

const day = startOfDay(DEMO_DATE);
const failures: string[] = [];

function ok(name: string) {
  console.log(`ok  ${name}`);
}

function fail(name: string, detail: string) {
  failures.push(`${name}: ${detail}`);
  console.error(`FAIL ${name}: ${detail}`);
}

async function resetDb() {
  await seedDemoDatabase(prisma);
}

async function userByEmail(email: string) {
  const u = await prisma.user.findUnique({ where: { email } });
  if (!u) throw new Error(`User ${email} missing`);
  return u;
}

async function customerByName(name: string) {
  const c = await prisma.customer.findFirst({ where: { name } });
  if (!c) throw new Error(`Customer ${name} missing`);
  return c;
}

async function runS1() {
  const matti = await userByEmail("siivooja1@demo.fi");
  const data0 = await getPlannerDay(matti.id);
  const shift = data0.shifts.find((s) => s.customer?.name.includes("Kalvola"));
  if (!shift) return fail("S1", "Kalvola shift not found");

  const res = await applyScheduleChange({
    type: "UPDATE_CLEANING",
    shiftId: shift.id,
    customerId: shift.customerId,
    cleanerId: matti.id,
    date: day,
    startTime: "08:15",
    endTime: "10:15",
    shiftType: shift.type,
    placement: "CLEANING",
  });
  if (!res.ok) return fail("S1", res.errors?.join("; ") ?? "update failed");

  const pending = await getPendingShiftChanges(day);
  const row = pending.find((p) => p.shiftId === shift.id);
  if (!row) return fail("S1", "no pending shift change after time edit");

  const data1 = await getPlannerDay(matti.id);
  if (!data1.awaitingSendShiftIds.includes(shift.id)) {
    return fail("S1", "shift not in awaitingSendShiftIds");
  }
  ok("S1");
}

async function runS2() {
  const matti = await userByEmail("siivooja1@demo.fi");
  const data = await getPlannerDay(matti.id);
  const short = Object.values(data.travelHintShort ?? {}).some(Boolean);
  if (!short) return fail("S2", "expected SHORT_TRAVEL hint on Matti day");
  const warning = data.warningObjs?.some((w) => w.code === "SHORT_TRAVEL");
  if (!warning) return fail("S2", "expected SHORT_TRAVEL in warningObjs");
  ok("S2 (seed shows short travel; save blocked only on overlap)");
}

async function runS3() {
  await resetDb();
  const matti = await userByEmail("siivooja1@demo.fi");
  const turo = await userByEmail("siivooja3@demo.fi");

  await prisma.sickReport.create({
    data: { cleanerId: matti.id, date: day, handled: false },
  });

  let open = await getOpenSickReports();
  if (open.length === 0) fail("S3", "expected open sick queue after report");

  const mattiShifts = await prisma.cleaningShift.findMany({
    where: { cleanerId: matti.id, date: day, status: "ACTIVE" },
  });
  for (const s of mattiShifts) {
    const res = await applyScheduleChange({
      type: "UPDATE_CLEANING",
      shiftId: s.id,
      customerId: s.customerId,
      cleanerId: turo.id,
      date: day,
      startTime: s.startTime,
      endTime: s.endTime,
      shiftType: s.type,
      placement: "CLEANING",
      fromCleanerId: matti.id,
    });
    if (!res.ok) return fail("S3", `reassign ${s.id}: ${res.errors?.join("; ")}`);
  }

  open = await getOpenSickReports();
  if (open.some((r) => r.cleanerId === matti.id)) {
    return fail("S3", "Matti still in sick queue after reassign");
  }

  const planner = await getPlannerDay(matti.id);
  if (!planner.sickToday) return fail("S3", "sickToday false");
  if (planner.sickUnresolved) return fail("S3", "sickUnresolved still true");
  ok("S3");
}

async function runS4() {
  await resetDb();
  const turo = await userByEmail("siivooja3@demo.fi");
  const uusi = await customerByName("Uusi Asiakas Demo");

  const res = await applyScheduleChange({
    type: "INSERT_CLEANING",
    customerId: uusi.id,
    cleanerId: turo.id,
    date: day,
    startTime: "13:00",
    endTime: "15:00",
    shiftType: "HOURLY",
    placement: "CLEANING",
  });
  if (!res.ok) return fail("S4", res.errors?.join("; ") ?? "insert failed");

  const pending = await getPendingShiftChanges(day);
  const row = pending.find(
    (p) => p.shift.customerId === uusi.id && p.shift.cleanerId === turo.id
  );
  if (!row) return fail("S4", "no pending change for first visit");
  if (!row.audience.customer || !row.audience.cleaner) {
    return fail("S4", "expected customer + cleaner in outbox audience");
  }
  ok("S4");
}

async function runS5() {
  await resetDb();
  const matti = await userByEmail("siivooja1@demo.fi");
  const ids = await orderedBlockIdsForDay(matti.id, day);
  const cleaning = await prisma.scheduleBlock.findMany({
    where: { cleanerId: matti.id, date: day, blockType: "CLEANING" },
    orderBy: { sortOrder: "asc" },
  });
  if (cleaning.length < 2) return fail("S5", "need 2 cleaning blocks");

  const swapped = [...ids];
  const a = swapped.indexOf(cleaning[0].id);
  const b = swapped.indexOf(cleaning[1].id);
  if (a < 0 || b < 0) return fail("S5", "block ids missing from order");
  [swapped[a], swapped[b]] = [swapped[b], swapped[a]];

  const pack = await packDayFromOrder(matti.id, day, swapped);
  if (!pack.ok) return fail("S5", pack.errors?.join("; ") ?? "pack failed");

  const after = await prisma.scheduleBlock.findMany({
    where: { cleanerId: matti.id, date: day, blockType: "CLEANING" },
    orderBy: { sortOrder: "asc" },
  });
  const changed = after.some(
    (bl, i) => bl.startTime !== cleaning[i].startTime
  );
  if (!changed) return fail("S5", "times unchanged after reorder");
  ok("S5");
}

async function runS6() {
  await resetDb();
  const matti = await userByEmail("siivooja1@demo.fi");
  await prisma.sickReport.create({
    data: { cleanerId: matti.id, date: day, handled: false },
  });
  const cleaner = await getCleanerDay(matti.id);
  if (cleaner.pendingNotifications.length > 0) {
    return fail("S6", "pending acks visible while sick");
  }
  if (!cleaner.sickReport) return fail("S6", "missing sickReport");
  ok("S6");
}

async function main() {
  console.log("verify-kayttoohje-scenarios (S1–S6)…\n");
  await resetDb();
  await runS1();
  await resetDb();
  await runS2();
  await runS3();
  await runS4();
  await runS5();
  await runS6();

  console.log("");
  if (failures.length) {
    console.error(`${failures.length} failure(s).`);
    process.exit(1);
  }
  console.log("All S1–S6 checks passed (S7 manual).");
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });