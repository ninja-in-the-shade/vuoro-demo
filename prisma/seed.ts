import { PrismaClient } from "@prisma/client";
import { DEMO_DAY, seedDemoDatabase } from "../src/lib/demo/seed-database";

const prisma = new PrismaClient();

async function main() {
  await seedDemoDatabase(prisma);
  console.log("Seed valmis. Demo-päivä:", DEMO_DAY.toISOString().slice(0, 10));
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });