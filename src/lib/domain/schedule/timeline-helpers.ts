import { getTravelMinutes } from "./travel";

export function isRealClientShift(shift: {
  placement?: string;
  customerId: string | null;
} | null | undefined): boolean {
  return !!(
    shift &&
    shift.placement !== "HOLD" &&
    shift.customerId
  );
}

export type TimelineBlockRef = {
  id: string;
  blockType: string;
  startTime: string;
  endTime: string;
  fromCustomerId?: string | null;
  toCustomerId?: string | null;
  shift?: {
    placement?: string;
    customerId: string | null;
  } | null;
};

export function customerIdForBlock(block: TimelineBlockRef): string | null {
  if (block.blockType !== "CLEANING" || !block.shift) return null;
  if (!isRealClientShift(block.shift)) return null;
  return block.shift.customerId;
}

export async function travelMinutesBeforeBlock(
  blocks: TimelineBlockRef[],
  index: number
): Promise<number | null> {
  const block = blocks[index];
  const toId = customerIdForBlock(block);
  if (!toId) return null;

  let fromId: string | null = null;
  for (let i = index - 1; i >= 0; i--) {
    const cid = customerIdForBlock(blocks[i]);
    if (cid) {
      fromId = cid;
      break;
    }
  }
  if (!fromId) return null;
  return getTravelMinutes(fromId, toId);
}