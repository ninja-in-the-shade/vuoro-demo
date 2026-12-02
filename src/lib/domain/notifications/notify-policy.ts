import { prisma } from "@/lib/db";
import type { VisitProfile } from "@prisma/client";

export async function shouldRecordInsertShiftChange(
  customerId: string | null | undefined
): Promise<boolean> {
  if (!customerId) return false;
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { visitProfile: true },
  });
  if (!customer) return false;
  return customer.visitProfile === "FIRST_VISIT";
}

export function shouldRecordInsertForProfile(profile: VisitProfile): boolean {
  return profile === "FIRST_VISIT";
}

/** Customer swap on an existing shift: same gate as first-visit insert. */
export async function shouldNotifyCustomerChange(
  customerId: string | null | undefined
): Promise<boolean> {
  return shouldRecordInsertShiftChange(customerId);
}