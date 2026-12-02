/** Option A: every timeline row is draggable (no TRAVEL rows). */
export function isDraggableBlock(block: {
  blockType: string;
  blockSource?: string;
  shiftId: string | null;
}): boolean {
  if (block.blockType === "TRAVEL") return false;
  if (block.blockType === "LUNCH") return true;
  if (block.blockType === "CLEANING" && block.shiftId) return true;
  return false;
}