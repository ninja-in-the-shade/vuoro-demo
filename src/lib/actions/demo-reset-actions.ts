"use server";

import { timingSafeEqual } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { seedDemoDatabase } from "@/lib/demo/seed-database";

function secretsMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function resetDemoDatabaseAction(
  token: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (process.env.DEMO_RESET_ENABLED !== "true") {
    return { ok: false, error: "Demo-nollaus ei ole käytössä." };
  }

  const secret = process.env.DEMO_RESET_SECRET?.trim();
  if (!secret) {
    return { ok: false, error: "Nollaus ei ole konfiguroitu." };
  }

  if (!token.trim() || !secretsMatch(token.trim(), secret)) {
    return { ok: false, error: "Virheellinen nollausavain." };
  }

  const prisma = new PrismaClient();
  try {
    await seedDemoDatabase(prisma);
    return { ok: true };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Nollaus epäonnistui.";
    return { ok: false, error: message };
  } finally {
    await prisma.$disconnect();
  }
}