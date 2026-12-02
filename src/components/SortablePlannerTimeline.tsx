"use client";

import { useEffect, useState } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { BlockSource, BlockType, ShiftPlacement } from "@prisma/client";
import { formatTimeRange } from "@/lib/format-time";
import { isDraggableBlock } from "@/lib/domain/schedule/draggable-block";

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

function rowDraggable(block: Block): boolean {
  return isDraggableBlock({
    blockType: block.blockType,
    blockSource: block.blockSource ?? "AUTO",
    shiftId:
      block.blockType === "CLEANING" ? (block.shift?.id ?? null) : null,
  });
}

function blockStyle(
  block: Block,
  pendingAckSet: Set<string>,
  awaitingSendSet: Set<string>,
  highlighted?: boolean
) {
  if (highlighted) {
    return "border-l-4 border-red-400 bg-red-100/80";
  }
  const isHold =
    block.blockType === "CLEANING" && block.shift?.placement === "HOLD";
  if (isHold) return "border-2 border-dashed border-[#6b7280] bg-[#f4f4f5]";
  if (
    block.blockType === "CLEANING" &&
    block.shift &&
    pendingAckSet.has(block.shift.id)
  ) {
    return "border-l-4 border-violet-600 bg-violet-50";
  }
  if (
    block.blockType === "CLEANING" &&
    block.shift &&
    awaitingSendSet.has(block.shift.id)
  ) {
    return "border-l-4 border-sky-600 bg-sky-50";
  }
  switch (block.blockType) {
    case "CLEANING":
      return "border-l-4 border-brand bg-[#eef2fb]";
    case "LUNCH":
      return "border-l-4 border-amber-500 bg-amber-50";
    default:
      return "";
  }
}

function TravelHint({ minutes, short }: { minutes: number; short?: boolean }) {
  return (
    <div
      className={`ml-10 flex items-center gap-2 py-1 text-xs ${
        short
          ? "bg-red-50 font-medium text-red-700"
          : "text-muted"
      }`}
    >
      <span aria-hidden className={short ? "text-red-500" : "text-[#9ca3af]"}>
        ↓
      </span>
      <span>
        Matka: ~{minutes} min{short ? " — liian lyhyt" : ""}
      </span>
    </div>
  );
}

const reorderGripHintId = "planner-reorder-touch-hint";

function SortableRow({
  block,
  pendingAckSet,
  awaitingSendSet,
  highlighted,
  onSelectShift,
  onSelectBlock,
}: {
  block: Block;
  pendingAckSet: Set<string>;
  awaitingSendSet: Set<string>;
  highlighted?: boolean;
  onSelectShift?: (shiftId: string) => void;
  onSelectBlock?: (blockId: string, blockType: BlockType) => void;
}) {
  const draggable = rowDraggable(block);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: block.id,
      disabled: !draggable,
    });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition: isDragging ? undefined : transition,
    opacity: isDragging ? 0.85 : 1,
  };

  const clickable =
    (block.blockType === "CLEANING" && block.shift && onSelectShift) ||
    (block.blockType === "LUNCH" && onSelectBlock);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex w-full gap-2 ${isDragging ? "relative z-10" : ""}`}
    >
      <button
        type="button"
        className="mt-1 flex h-11 w-11 shrink-0 cursor-grab touch-none items-center justify-center rounded border border-[var(--border)] bg-surface text-muted hover:bg-[#eef2fb] active:cursor-grabbing sm:h-10 sm:w-8"
        title="Vedä järjestääksesi"
        aria-label="Järjestä vetämällä"
        disabled={!draggable}
        {...attributes}
        aria-describedby={draggable ? reorderGripHintId : undefined}
        {...listeners}
      >
        ⋮⋮
      </button>
      <div
        className={`min-w-0 flex-1 rounded-lg p-4 shadow-sm ${isDragging ? "shadow-md" : ""} ${blockStyle(
          block,
          pendingAckSet,
          awaitingSendSet,
          highlighted
        )} ${clickable ? "cursor-pointer hover:opacity-95" : ""}`}
        onClick={() => {
          if (block.blockType === "CLEANING" && block.shift && onSelectShift) {
            onSelectShift(block.shift.id);
          } else if (block.blockType === "LUNCH" && onSelectBlock) {
            onSelectBlock(block.id, block.blockType);
          }
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          if (block.blockType === "CLEANING" && block.shift && onSelectShift) {
            onSelectShift(block.shift.id);
          } else if (block.blockType === "LUNCH" && onSelectBlock) {
            onSelectBlock(block.id, block.blockType);
          }
        }}
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">
              {block.shift?.placement === "HOLD" ? "Varaslotti" : labels[block.blockType]}
            </span>
            {block.shift &&
              block.blockType === "CLEANING" &&
              awaitingSendSet.has(block.shift.id) && (
                <span className="rounded-md bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-900">
                  Odottaa ilmoitusta
                </span>
              )}
            {block.shift &&
              block.blockType === "CLEANING" &&
              pendingAckSet.has(block.shift.id) && (
                <span className="rounded-md bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-900">
                  Odottaa vahvistusta
                </span>
              )}
          </div>
          <span className="text-base font-semibold text-brand">
            {formatTimeRange(block.startTime, block.endTime)}
          </span>
        </div>
        {block.shift && (
          <p className="mt-2 text-sm text-brand">
            {block.shift.placement === "HOLD"
              ? "Täytevuoro — ei vielä asiakasta"
              : (block.shift.customer?.name ?? "—")}
            {block.shift.placement !== "HOLD" &&
              (block.shift.type === "HOURLY" ? " · tuntisiivous" : " · pakettisiivous")}
          </p>
        )}
      </div>
    </div>
  );
}

export type TimelineEmptyReason = "sick_day" | "sick_handled" | "no_blocks";

export function SortablePlannerTimeline({
  blocks,
  travelHintMinutes,
  travelHintShort,
  highlightedBlockIds,
  pendingAckShiftIds,
  awaitingSendShiftIds,
  emptyReason,
  onSelectShift,
  onSelectBlock,
  onReorder,
  reorderError,
}: {
  blocks: Block[];
  travelHintMinutes?: Record<string, number>;
  travelHintShort?: Record<string, boolean>;
  highlightedBlockIds?: Set<string>;
  pendingAckShiftIds?: string[];
  awaitingSendShiftIds?: string[];
  emptyReason?: TimelineEmptyReason;
  onSelectShift?: (shiftId: string) => void;
  onSelectBlock?: (blockId: string, blockType: BlockType) => void;
  onReorder: (orderedIds: string[]) => Promise<void>;
  reorderError?: string | null;
}) {
  const [orderedBlocks, setOrderedBlocks] = useState(blocks);
  useEffect(() => {
    setOrderedBlocks(blocks);
  }, [blocks]);

  const pendingAckSet = new Set(pendingAckShiftIds ?? []);
  const awaitingSendSet = new Set(awaitingSendShiftIds ?? []);
  const hints = travelHintMinutes ?? {};
  const shortHints = travelHintShort ?? {};
  const highlight = highlightedBlockIds ?? new Set<string>();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = orderedBlocks.findIndex((b) => b.id === active.id);
    const newIndex = orderedBlocks.findIndex((b) => b.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(orderedBlocks, oldIndex, newIndex);
    await onReorder(next.map((b) => b.id));
  }

  if (orderedBlocks.length === 0) {
    const reason = emptyReason ?? "no_blocks";
    if (reason === "sick_day") {
      return (
        <div className="min-h-[5.5rem] rounded-xl border border-red-200 bg-red-50/90 px-5 py-6 text-sm text-red-900">
          <p>
            Sairaspoikkeama — käsittele vuorot <strong>Sairaspoikkeamat</strong>-jonosta.
          </p>
        </div>
      );
    }
    if (reason === "sick_handled") {
      return (
        <div className="min-h-[5.5rem] rounded-xl border border-red-200/80 bg-red-50/80 px-5 py-6 text-sm text-red-900">
          <p className="font-medium">
            Sairaspoikkeama kirjattu tälle päivälle — vuorot käsitelty.
          </p>
        </div>
      );
    }
    return (
      <p className="min-h-[5.5rem] pt-1 text-sm text-muted">
        Ei suunniteltuja vuoroja tälle päivälle.
      </p>
    );
  }

  return (
    <div className="space-y-1">
      {reorderError && <p className="mb-2 text-sm text-red-600">{reorderError}</p>}
      <p
        id={reorderGripHintId}
        className="mb-2 text-xs text-muted md:hidden"
      >
        Järjestä: paina pitkään ⋮⋮ ja vedä.
      </p>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={(e) => void handleDragEnd(e)}
      >
        <SortableContext
          items={orderedBlocks.map((b) => b.id)}
          strategy={verticalListSortingStrategy}
        >
          {orderedBlocks.map((block) => (
            <div key={block.id} className="space-y-1">
              {hints[block.id] != null && (
                <TravelHint
                  minutes={hints[block.id]}
                  short={shortHints[block.id]}
                />
              )}
              <SortableRow
                block={block}
                pendingAckSet={pendingAckSet}
                awaitingSendSet={awaitingSendSet}
                highlighted={highlight.has(block.id)}
                onSelectShift={onSelectShift}
                onSelectBlock={onSelectBlock}
              />
            </div>
          ))}
        </SortableContext>
      </DndContext>
    </div>
  );
}