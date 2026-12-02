import { prisma } from "@/lib/db";

export async function getTravelMinutes(
  fromCustomerId: string | null,
  toCustomerId: string | null
): Promise<number> {
  if (!fromCustomerId || !toCustomerId) return 15;
  if (fromCustomerId === toCustomerId) return 0;

  const row = await prisma.travelTime.findUnique({
    where: {
      fromCustomerId_toCustomerId: { fromCustomerId, toCustomerId },
    },
  });
  if (row) return row.minutes;

  const reverse = await prisma.travelTime.findUnique({
    where: {
      fromCustomerId_toCustomerId: {
        fromCustomerId: toCustomerId,
        toCustomerId: fromCustomerId,
      },
    },
  });
  return reverse?.minutes ?? 20;
}