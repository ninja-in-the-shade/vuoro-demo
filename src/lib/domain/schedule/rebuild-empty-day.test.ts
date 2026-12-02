import { PrismaClient } from "@prisma/client";
import { startOfDay } from "date-fns";
import { rebuildBlocksForCleanerDay } from "./rebuild-blocks";
import { applyScheduleChange } from "./apply-change";

const prisma = new PrismaClient();
const TEST_DAY = startOfDay(new Date("2099-06-02T00:00:00.000Z"));

async function run() {
  const cleaner = await prisma.user.create({
    data: {
      email: `test-empty-day-${Date.now()}@demo.fi`,
      passwordHash: "x",
      name: "Test",
      role: "CLEANER",
    },
  });
  const customer = await prisma.customer.create({
    data: { name: "Asiakas", address: "a", preferredChannel: "EMAIL" },
  });

  const shift = await prisma.cleaningShift.create({
    data: {
      customerId: customer.id,
      cleanerId: cleaner.id,
      date: TEST_DAY,
      startTime: "08:00",
      endTime: "10:00",
      type: "HOURLY",
      placement: "CLEANING",
      status: "ACTIVE",
    },
  });

  await rebuildBlocksForCleanerDay(cleaner.id, TEST_DAY);

  await prisma.scheduleBlock.create({
    data: {
      cleanerId: cleaner.id,
      date: TEST_DAY,
      blockType: "LUNCH",
      blockSource: "MANUAL",
      startTime: "08:30",
      endTime: "09:00",
      sortOrder: 99,
    },
  });

  await prisma.cleaningShift.update({
    where: { id: shift.id },
    data: { status: "CANCELLED" },
  });
  await rebuildBlocksForCleanerDay(cleaner.id, TEST_DAY);

  const leftover = await prisma.scheduleBlock.count({
    where: { cleanerId: cleaner.id, date: TEST_DAY },
  });
  if (leftover !== 0) {
    throw new Error(`expected 0 blocks after cancel all, got ${leftover}`);
  }

  const insert = await applyScheduleChange({
    type: "INSERT_CLEANING",
    cleanerId: cleaner.id,
    date: TEST_DAY,
    customerId: customer.id,
    startTime: "08:00",
    endTime: "10:00",
    shiftType: "HOURLY",
    placement: "CLEANING",
  });
  if (!insert.ok) {
    throw new Error(
      `insert after empty day failed: ${insert.errors?.join(", ") ?? "?"}`
    );
  }

  await prisma.scheduleBlock.deleteMany({ where: { cleanerId: cleaner.id } });
  await prisma.cleaningShift.deleteMany({ where: { cleanerId: cleaner.id } });
  await prisma.customer.delete({ where: { id: customer.id } });
  await prisma.user.delete({ where: { id: cleaner.id } });
  await prisma.$disconnect();

  console.log("rebuild-empty-day.test.ts ok");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});