import { getTravelMinutes } from "./travel";
import { durationMinutes, timeToMinutes } from "@/lib/time";
import {
  customerIdForBlock,
  type TimelineBlockRef,
} from "./timeline-helpers";

export type DayBlock = {
  id: string;
  blockType: "CLEANING" | "LUNCH" | "TRAVEL";
  startTime: string;
  endTime: string;
  fromCustomerId?: string | null;
  toCustomerId?: string | null;
  shiftId?: string | null;
  sortOrder?: number;
  shift?: {
    placement?: string;
    customerId: string | null;
  } | null;
};

export type DayWarning = {
  code: "SHORT_TRAVEL" | "OVERLAP";
  message: string;
  blockIds: string[];
};

const typeFi: Record<DayBlock["blockType"], string> = {
  CLEANING: "siivous",
  LUNCH: "lounas",
  TRAVEL: "siirtymä",
};

function slotOverlaps(
  a: { startTime: string; endTime: string },
  b: { startTime: string; endTime: string }
): boolean {
  const startA = timeToMinutes(a.startTime);
  const endA = timeToMinutes(a.endTime);
  const startB = timeToMinutes(b.startTime);
  const endB = timeToMinutes(b.endTime);
  return startA < endB && startB < endA;
}

function timelineOrder(a: DayBlock, b: DayBlock): number {
  const so = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  if (so !== 0) return so;
  return a.startTime.localeCompare(b.startTime);
}

export async function validateDayBlocks(
  blocks: DayBlock[]
): Promise<DayWarning[]> {
  const warnings: DayWarning[] = [];
  const visible = blocks.filter((b) => b.blockType !== "TRAVEL");
  const sorted = [...visible].sort(timelineOrder);

  const seenOverlap = new Set<string>();

  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const a = sorted[i];
      const b = sorted[j];
      if (!slotOverlaps(a, b)) continue;
      const key = [a.id, b.id].sort().join("-");
      if (seenOverlap.has(key)) continue;
      seenOverlap.add(key);
      warnings.push({
        code: "OVERLAP",
        message: `Päällekkäisyys: ${typeFi[a.blockType]} ${a.startTime}–${a.endTime} ja ${typeFi[b.blockType]} ${b.startTime}–${b.endTime}`,
        blockIds: [a.id, b.id],
      });
    }
  }

  let lastReal: TimelineBlockRef | null = null;

  for (const block of sorted) {
    const ref: TimelineBlockRef = {
      id: block.id,
      blockType: block.blockType,
      startTime: block.startTime,
      endTime: block.endTime,
      fromCustomerId: block.fromCustomerId,
      toCustomerId: block.toCustomerId,
      shift: block.shift ?? null,
    };

    const toId = customerIdForBlock(ref);
    if (toId && lastReal) {
      const fromId = customerIdForBlock(lastReal);
      if (fromId) {
        const required = await getTravelMinutes(fromId, toId);
        const gap = durationMinutes(lastReal.endTime, block.startTime);
        if (gap < required) {
          warnings.push({
            code: "SHORT_TRAVEL",
            message: `Matkaa tarvitaan ~${required} min (${lastReal.endTime} → ${block.startTime}), väliä on ${gap} min.`,
            blockIds: [lastReal.id, block.id],
          });
        }
      }
    }

    if (toId) {
      lastReal = ref;
    }
  }

  return warnings;
}