import {
  PrismaClient,
  Role,
  ShiftType,
  VisitProfile,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { startOfDay } from "date-fns";
import { rebuildBlocksForCleanerDay } from "@/lib/domain/schedule/rebuild-blocks";
import { timeToMinutes } from "@/lib/time";

export const DEMO_DAY = startOfDay(new Date("2025-12-02T00:00:00.000Z"));

export function getDemoSeedPassword(): string {
  const value = process.env.DEMO_SEED_PASSWORD?.trim();
  if (!value) {
    throw new Error(
      "DEMO_SEED_PASSWORD puuttuu. Aseta se .env-tiedostoon tai Fly-salaisuutena."
    );
  }
  return value;
}

async function syncDayPlanFromBlocks(
  prisma: PrismaClient,
  cleanerId: string,
  workDayStart: string
) {
  const lunch = await prisma.scheduleBlock.findFirst({
    where: {
      cleanerId,
      date: DEMO_DAY,
      blockType: "LUNCH",
    },
    orderBy: { startTime: "asc" },
  });
  const lunchStart = lunch?.startTime ?? workDayStart;
  const lunchEnd = lunch?.endTime ?? workDayStart;
  await prisma.cleanerDayPlan.upsert({
    where: { cleanerId_date: { cleanerId, date: DEMO_DAY } },
    create: {
      cleanerId,
      date: DEMO_DAY,
      lunchStart,
      lunchEnd,
      lunchSource: "AUTO",
      workDayStart,
    },
    update: { lunchStart, lunchEnd, workDayStart },
  });
}

/** Wipes and reseeds the full demo dataset (shared demo + local). */
export async function seedDemoDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.cleanerDayPlan.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.shiftChange.deleteMany();
  await prisma.scheduleBlock.deleteMany();
  await prisma.sickReport.deleteMany();
  await prisma.cleaningShift.deleteMany();
  await prisma.travelTime.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.user.deleteMany();

  const hash = await bcrypt.hash(getDemoSeedPassword(), 10);

  const planner = await prisma.user.create({
    data: {
      email: "suunnittelija@demo.fi",
      passwordHash: hash,
      name: "Anna Suunnittelija",
      role: Role.PLANNER,
    },
  });

  const matti = await prisma.user.create({
    data: {
      email: "siivooja1@demo.fi",
      passwordHash: hash,
      name: "Matti Siivooja",
      role: Role.CLEANER,
    },
  });

  const liisa = await prisma.user.create({
    data: {
      email: "siivooja2@demo.fi",
      passwordHash: hash,
      name: "Liisa Siivooja",
      role: Role.CLEANER,
    },
  });

  const turo = await prisma.user.create({
    data: {
      email: "siivooja3@demo.fi",
      passwordHash: hash,
      name: "Turo Tuuraaja",
      role: Role.CLEANER,
    },
  });

  const cA = await prisma.customer.create({
    data: {
      name: "K-Super Kalvola",
      address: "Kalvolantie 1, Helsinki",
      preferredChannel: "EMAIL",
      contactEmail: "asiakas.kalvola@demo.fi",
    },
  });
  const cB = await prisma.customer.create({
    data: {
      name: "Toimisto Nordic",
      address: "Pasila, Helsinki",
      preferredChannel: "SMS",
      contactPhone: "+358400000001",
    },
  });
  const cC = await prisma.customer.create({
    data: {
      name: "Ravintola Puisto",
      address: "Kaisaniemi, Helsinki",
      preferredChannel: "EMAIL",
      contactEmail: "ravintola@demo.fi",
    },
  });
  const cD = await prisma.customer.create({
    data: {
      name: "Koulu Töölö",
      address: "Töölö, Helsinki",
      preferredChannel: "SMS",
      contactPhone: "+358400000002",
    },
  });

  await prisma.customer.create({
    data: {
      name: "Uusi Asiakas Demo",
      address: "Kamppi, Helsinki",
      preferredChannel: "EMAIL",
      contactEmail: "uusi.asiakas@demo.fi",
      visitProfile: VisitProfile.FIRST_VISIT,
    },
  });

  const pairs: [string, string, number][] = [
    [cA.id, cB.id, 25],
    [cB.id, cC.id, 20],
    [cA.id, cC.id, 30],
    [cC.id, cD.id, 15],
    [cB.id, cD.id, 18],
  ];
  for (const [from, to, minutes] of pairs) {
    await prisma.travelTime.create({
      data: { fromCustomerId: from, toCustomerId: to, minutes },
    });
  }

  const shifts = [
    {
      customerId: cA.id,
      cleanerId: matti.id,
      startTime: "08:00",
      endTime: "10:00",
      type: ShiftType.HOURLY,
    },
    {
      customerId: cB.id,
      cleanerId: matti.id,
      startTime: "10:15",
      endTime: "11:15",
      type: ShiftType.PACKAGE,
    },
    {
      customerId: cC.id,
      cleanerId: matti.id,
      startTime: "12:30",
      endTime: "14:30",
      type: ShiftType.HOURLY,
    },
  ];

  for (const s of shifts) {
    await prisma.cleaningShift.create({
      data: { ...s, date: DEMO_DAY, status: "ACTIVE" },
    });
  }

  await prisma.cleaningShift.create({
    data: {
      customerId: cD.id,
      cleanerId: liisa.id,
      date: DEMO_DAY,
      startTime: "09:00",
      endTime: "12:00",
      type: ShiftType.PACKAGE,
      status: "ACTIVE",
    },
  });

  void planner;
  void turo;

  await rebuildBlocksForCleanerDay(matti.id, DEMO_DAY);
  await rebuildBlocksForCleanerDay(liisa.id, DEMO_DAY);

  await syncDayPlanFromBlocks(prisma, matti.id, "08:00");
  await syncDayPlanFromBlocks(prisma, liisa.id, "09:00");

  for (const cleanerId of [matti.id, liisa.id]) {
    const ends = await prisma.scheduleBlock.findMany({
      where: { cleanerId, date: DEMO_DAY, blockType: { not: "TRAVEL" } },
      select: { endTime: true },
    });
    const maxEnd = Math.max(...ends.map((r) => timeToMinutes(r.endTime)), 0);
    if (maxEnd >= 24 * 60) {
      console.warn("Seed: päivä ylittää keskiyön cleaner", cleanerId, "max", maxEnd);
    }
  }
}