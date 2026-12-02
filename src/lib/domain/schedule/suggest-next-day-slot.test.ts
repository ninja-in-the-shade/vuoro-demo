import { PrismaClient } from "@prisma/client";
import { startOfDay } from "date-fns";
import { suggestNextDaySlot } from "./suggest-next-day-slot";

const prisma = new PrismaClient();
const TEST_DAY = startOfDay(new Date("2099-06-01T00:00:00.000Z"));

async function run() {
  const cleaner = await prisma.user.create({
    data: {
      email: `test-next-slot-${Date.now()}@demo.fi`,
      passwordHash: "x",
      name: "Test",
      role: "CLEANER",
    },
  });
  const cA = await prisma.customer.create({
    data: { name: "A", address: "a", preferredChannel: "EMAIL" },
  });
  const cB = await prisma.customer.create({
    data: { name: "B", address: "b", preferredChannel: "EMAIL" },
  });
  await prisma.travelTime.create({
    data: { fromCustomerId: cA.id, toCustomerId: cB.id, minutes: 25 },
  });

  const shift = await prisma.cleaningShift.create({
    data: {
      customerId: cA.id,
      cleanerId: cleaner.id,
      date: TEST_DAY,
      startTime: "08:00",
      endTime: "10:00",
      type: "HOURLY",
      placement: "CLEANING",
      status: "ACTIVE",
    },
  });

  await prisma.scheduleBlock.create({
    data: {
      cleanerId: cleaner.id,
      date: TEST_DAY,
      blockType: "CLEANING",
      blockSource: "AUTO",
      startTime: "08:00",
      endTime: "10:00",
      sortOrder: 0,
      shiftId: shift.id,
      toCustomerId: cA.id,
    },
  });

  const withTravel = await suggestNextDaySlot(cleaner.id, TEST_DAY, {
    slotType: "CLEANING",
    customerId: cB.id,
    durationMinutes: 60,
  });
  if (withTravel.startTime !== "10:25") {
    throw new Error(`expected 10:25 got ${withTravel.startTime}`);
  }

  const lunch = await prisma.scheduleBlock.create({
    data: {
      cleanerId: cleaner.id,
      date: TEST_DAY,
      blockType: "LUNCH",
      blockSource: "AUTO",
      startTime: "11:00",
      endTime: "11:30",
      sortOrder: 1,
    },
  });
  void lunch;

  const afterLunch = await suggestNextDaySlot(cleaner.id, TEST_DAY, {
    slotType: "LUNCH",
    durationMinutes: 30,
  });
  if (afterLunch.startTime !== "11:30") {
    throw new Error(`expected 11:30 got ${afterLunch.startTime}`);
  }

  await prisma.scheduleBlock.deleteMany({ where: { cleanerId: cleaner.id } });
  await prisma.cleaningShift.deleteMany({ where: { cleanerId: cleaner.id } });
  await prisma.travelTime.deleteMany({
    where: { OR: [{ fromCustomerId: cA.id }, { toCustomerId: cB.id }] },
  });
  await prisma.customer.deleteMany({ where: { id: { in: [cA.id, cB.id] } } });
  await prisma.user.delete({ where: { id: cleaner.id } });
  await prisma.$disconnect();

  console.log("suggest-next-day-slot.test.ts ok");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});