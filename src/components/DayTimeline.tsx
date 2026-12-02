"use client";

import type { BlockSource, BlockType, ShiftPlacement } from "@prisma/client";
import { formatTimeRange } from "@/lib/format-time";

type Block = {
  id: string;
  blockType: BlockType;
  startTime: string;
  endTime: string;
  blockSource?: BlockSource;
  shift?: {
    id: string;
    customer: { name: string } | null;
    placement?: ShiftPlacement;
    type: string;
    status: string;
  } | null;
};

const labels: Record<BlockType, string> = {
  CLEANING: "Siivous",
  LUNCH: "Lounas",
  TRAVEL: "Siirtymä",
};

function blockStyle(
  block: Block,
  pendingAckShiftIds?: Set<string>
): string {
  const isHold =
    block.blockType === "CLEANING" && block.shift?.placement === "HOLD";
  if (isHold) {
    return "border-2 border-dashed border-[#6b7280] bg-[#f4f4f5]";
  }
  if (
    block.blockType === "CLEANING" &&
    block.shift &&
    pendingAckShiftIds?.has(block.shift.id)
  ) {
    return "border-l-4 border-violet-600 bg-violet-50";
  }
  switch (block.blockType) {
    case "CLEANING":
      return "border-l-4 border-brand bg-[#eef2fb]";
    case "LUNCH":
      return "border-l-4 border-amber-500 bg-amber-50";
    case "TRAVEL":
      return "border-l-4 border-[#6b7280] bg-[#eceff3]";
    default:
      return "";
  }
}

export function DayTimeline({
  blocks,
  onSelectShift,
  onSelectBlock,
  pendingAckShiftIds,
}: {
  blocks: Block[];
  onSelectShift?: (shiftId: string) => void;
  onSelectBlock?: (blockId: string, blockType: BlockType) => void;
  pendingAckShiftIds?: string[];
}) {
  const pendingSet = new Set(pendingAckShiftIds ?? []);

  const visible = blocks.filter((b) => b.blockType !== "TRAVEL");

  return (
    <div className="space-y-3">
      {visible.map((block) => {
        const clickable =
          (block.blockType === "CLEANING" && block.shift && onSelectShift) ||
          (block.blockType !== "CLEANING" && onSelectBlock);

        return (
          <div
            key={block.id}
            className={`rounded-lg p-4 shadow-sm ${blockStyle(block, pendingSet)} ${
              clickable ? "cursor-pointer hover:opacity-95" : ""
            }`}
            onClick={() => {
              if (block.blockType === "CLEANING" && block.shift && onSelectShift) {
                onSelectShift(block.shift.id);
              } else if (block.blockType !== "CLEANING" && onSelectBlock) {
                onSelectBlock(block.id, block.blockType);
              }
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              if (block.blockType === "CLEANING" && block.shift && onSelectShift) {
                onSelectShift(block.shift.id);
              } else if (block.blockType !== "CLEANING" && onSelectBlock) {
                onSelectBlock(block.id, block.blockType);
              }
            }}
            role={clickable ? "button" : undefined}
            tabIndex={clickable ? 0 : undefined}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">
                {block.shift?.placement === "HOLD" ? "Varaslotti" : labels[block.blockType]}
              </span>
              <span className="text-base font-semibold text-brand">
                {formatTimeRange(block.startTime, block.endTime)}
              </span>
            </div>
            {block.shift &&
              block.blockType === "CLEANING" &&
              pendingSet.has(block.shift.id) && (
                <span className="mt-2 inline-block rounded-md bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-900">
                  Odottaa vahvistusta
                </span>
              )}
            {block.shift && (
              <p className="mt-2 text-sm text-brand">
                {block.shift.placement === "HOLD"
                  ? "Täytevuoro — ei vielä asiakasta"
                  : block.shift.customer?.name ?? "—"}
                {block.shift.placement !== "HOLD" &&
                  (block.shift.type === "HOURLY" ? " · tuntisiivous" : " · pakettisiivous")}
              </p>
            )}
            {block.blockType === "TRAVEL" && (
              <p className="mt-2 text-xs text-muted">Matka asiakkaalle</p>
            )}
          </div>
        );
      })}
      {visible.length === 0 && (
        <p className="text-sm text-muted">Ei aikajanalla näytettäviä blokkeja.</p>
      )}
    </div>
  );
}