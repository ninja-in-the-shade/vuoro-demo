"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SortablePlannerTimeline } from "@/components/SortablePlannerTimeline";
import { reorderDayBlocksAction } from "@/lib/actions/schedule-actions";
import { VuoroFormSheet } from "@/components/VuoroFormSheet";
import { BlockTimeSheet } from "@/components/BlockTimeSheet";
import { Button } from "@/components/ui";
import type { Customer, User } from "@prisma/client";
import type { getPlannerDay } from "@/lib/queries";
import { formatDemoDateFi } from "@/lib/demo-date";
import { formatTimeRange } from "@/lib/format-time";
import Link from "next/link";
import type { BlockType } from "@prisma/client";
import type { TimelineEmptyReason } from "@/components/SortablePlannerTimeline";

type PlannerData = Awaited<ReturnType<typeof getPlannerDay>>;

function scheduleEmptyReason(data: PlannerData): TimelineEmptyReason {
  if (data.sickUnresolved) return "sick_day";
  if (data.sickToday) return "sick_handled";
  return "no_blocks";
}

function PlannerEmptySchedule({ reason }: { reason: TimelineEmptyReason }) {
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
type SickReport = Awaited<
  ReturnType<typeof import("@/lib/queries").getOpenSickReports>
>[number];

export function PlannerClient({
  data,
  customers,
  sickReports,
  allCleaners,
  sickCleanerIds,
  globalPendingNotificationCount,
}: {
  data: PlannerData;
  customers: Customer[];
  sickReports: SickReport[];
  allCleaners: User[];
  sickCleanerIds: string[];
  globalPendingNotificationCount: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [view, setView] = useState<"timeline" | "list">("timeline");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editShiftId, setEditShiftId] = useState<string | null>(null);
  const [editManualBlock, setEditManualBlock] = useState<{
    id: string;
    blockType: "LUNCH";
    startTime: string;
    endTime: string;
    cleanerId: string;
  } | null>(null);
  const [blockSheet, setBlockSheet] = useState<{
    id: string;
    type: BlockType;
    blockSource: import("@prisma/client").BlockSource;
    start: string;
    end: string;
  } | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const editShift =
    data.shifts.find((s) => s.id === editShiftId) ??
    sickReports.flatMap((r) => r.shifts).find((s) => s.id === editShiftId) ??
    null;
  const selectedIsSick = data.sickUnresolved;
  const selectedSickDay = data.sickToday;
  const addDayDisabled = selectedSickDay;

  const highlightedBlockIds = useMemo(() => {
    const ids = new Set<string>();
    for (const w of data.warningObjs) {
      for (const id of w.blockIds) ids.add(id);
    }
    for (const [blockId, short] of Object.entries(data.travelHintShort ?? {})) {
      if (short) ids.add(blockId);
    }
    return ids;
  }, [data.warningObjs, data.travelHintShort]);

  function selectCleaner(id: string) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("cleaner", id);
    router.push(`/planner?${params.toString()}`);
  }

  function openCreate() {
    setEditShiftId(null);
    setEditManualBlock(null);
    setSheetOpen(true);
  }

  function openShift(shiftId: string) {
    setEditShiftId(shiftId);
    setEditManualBlock(null);
    setSheetOpen(true);
  }

  function openManualBlock(block: (typeof data.blocks)[number]) {
    if (block.blockType !== "LUNCH" || block.blockSource !== "MANUAL") {
      return;
    }
    setEditShiftId(null);
    setEditManualBlock({
      id: block.id,
      blockType: block.blockType,
      startTime: block.startTime,
      endTime: block.endTime,
      cleanerId: block.cleanerId,
    });
    setSheetOpen(true);
  }

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-brand">Päivän suunnittelu</h1>
            <p className="mt-1 text-base text-muted">Demo: tiistai {formatDemoDateFi()}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/planner/outbox"
              className="inline-flex items-center gap-2 text-sm font-medium text-brand underline"
            >
              Lähetysjono
              {globalPendingNotificationCount > 0 && (
                <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-white no-underline">
                  {globalPendingNotificationCount}
                </span>
              )}
            </Link>
            <Button
              type="button"
              onClick={openCreate}
              disabled={addDayDisabled}
              aria-disabled={addDayDisabled}
              title={
                addDayDisabled
                  ? selectedIsSick
                    ? "Siivooja on sairaana — käsittele ensin Sairaspoikkeamat"
                    : "Siivooja on merkitty sairaaksi tälle päivälle"
                  : undefined
              }
              className={
                addDayDisabled
                  ? "disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:opacity-100 disabled:shadow-none hover:disabled:bg-slate-200"
                  : undefined
              }
            >
              Lisää päivään
            </Button>
          </div>
        </div>
        <div className="min-h-[2.75rem] text-sm">
          {addDayDisabled ? (
            <p className="font-medium text-red-700">
              Valittu siivooja on sairaana tänään — uusia merkintöjä ei lisätä.
            </p>
          ) : (
            <span className="invisible select-none" aria-hidden>
              .
            </span>
          )}
        </div>
      </div>

      {sickReports.length > 0 && (
        <div className="space-y-4 rounded-xl border border-red-300 bg-red-50 p-5">
          <h2 className="text-lg font-semibold text-red-900">Sairaspoikkeamat</h2>
          <p className="text-sm text-red-900">
            Käsittele vuorot yksi kerrallaan: avaa vuoro, siirrä tuuraajalle tai peruuta.
          </p>
          {sickReports.map((r) => (
            <div key={r.id} className="rounded-lg bg-surface p-4 text-sm text-brand">
              <p className="font-medium">
                {r.cleaner.name} — sairausilmoitus {formatDemoDateFi()}
              </p>
              <ul className="mt-3 space-y-2">
                {r.shifts.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="text-left font-medium text-brand underline"
                      onClick={() => openShift(s.id)}
                    >
                      {formatTimeRange(s.startTime, s.endTime)} ·{" "}
                      {s.customer?.name ?? "—"}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {data.cleaners.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => selectCleaner(c.id)}
            className={`rounded-full px-5 py-2 text-sm font-medium ${
              data.selectedId === c.id
                ? "bg-brand text-white"
                : "border-2 border-brand bg-surface text-brand"
            }`}
          >
            {c.name}
            {sickCleanerIds.includes(c.id) && (
              <span className="ml-1.5 text-xs font-medium text-red-600">· sairas</span>
            )}
          </button>
        ))}
      </div>

      {data.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950">
          <p className="font-semibold">Aikajanan varoitukset</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {data.warnings.map((w, i) => (
              <li key={`${i}-${w}`}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex gap-6 border-b border-[var(--border)] pb-3">
        <button
          type="button"
          className={`text-sm font-semibold ${view === "timeline" ? "text-brand" : "text-muted"}`}
          onClick={() => setView("timeline")}
        >
          Aikajana
        </button>
        <button
          type="button"
          className={`text-sm font-semibold ${view === "list" ? "text-brand" : "text-muted"}`}
          onClick={() => setView("list")}
        >
          Lista
        </button>
      </div>

      {view === "timeline" ? (
        <SortablePlannerTimeline
          emptyReason={
            data.blocks.length === 0 ? scheduleEmptyReason(data) : undefined
          }
          travelHintMinutes={data.travelHintMinutes}
          travelHintShort={data.travelHintShort}
          highlightedBlockIds={highlightedBlockIds}
          blocks={data.blocks.map((b) => ({
            id: b.id,
            blockType: b.blockType,
            startTime: b.startTime,
            endTime: b.endTime,
            blockSource: b.blockSource,
            shift: b.shift
              ? {
                  id: b.shift.id,
                  customer: b.shift.customer,
                  placement: b.shift.placement,
                  type: b.shift.type,
                  status: b.shift.status,
                }
              : null,
          }))}
          onSelectShift={openShift}
          onSelectBlock={(id, type) => {
            const block = data.blocks.find((b) => b.id === id);
            if (!block) return;
            if (block.blockType === "LUNCH") {
              if (block.blockSource === "MANUAL") {
                openManualBlock(block);
              } else {
                setBlockSheet({
                  id,
                  type,
                  blockSource: block.blockSource,
                  start: block.startTime,
                  end: block.endTime,
                });
              }
              return;
            }
          }}
          pendingAckShiftIds={data.pendingAckShiftIds}
          awaitingSendShiftIds={data.awaitingSendShiftIds}
          reorderError={reorderError}
          onReorder={async (orderedIds) => {
            if (!data.selectedId) return;
            setReorderError(null);
            const res = await reorderDayBlocksAction(data.selectedId, orderedIds);
            if (!res.ok) {
              const overflow =
                res.errors?.some((e) =>
                  e.includes("24:00") || e.includes("kalenteriin")
                ) ?? false;
              if (!overflow) {
                setReorderError(
                  res.errors?.join(" ") ?? "Järjestys epäonnistui"
                );
              }
            }
            router.refresh();
          }}
        />
      ) : data.shifts.length === 0 ? (
        <PlannerEmptySchedule reason={scheduleEmptyReason(data)} />
      ) : (
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--border)] text-muted">
              <th className="px-4 py-3">Aika</th>
              <th className="px-4 py-3">Asiakas</th>
              <th className="px-4 py-3">Tyyppi</th>
            </tr>
          </thead>
          <tbody>
            {data.shifts.map((s) => (
              <tr
                key={s.id}
                className="cursor-pointer border-b border-[var(--border)] hover:bg-surface"
                onClick={() => openShift(s.id)}
              >
                <td className="px-4 py-3 font-medium text-brand">
                  {formatTimeRange(s.startTime, s.endTime)}
                </td>
                <td className="px-4 py-3">
                  {s.placement === "HOLD"
                    ? "Varaslotti"
                    : (s.customer?.name ?? "—")}
                </td>
                <td className="px-4 py-3">
                  {s.placement === "HOLD"
                    ? "Täyte"
                    : s.type === "HOURLY"
                      ? "Tuntisiivous"
                      : "Paketti"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <VuoroFormSheet
        open={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setEditManualBlock(null);
          router.refresh();
        }}
        customers={customers}
        cleaners={allCleaners}
        sickCleanerIds={sickCleanerIds}
        shift={editShift}
        manualBlock={editManualBlock}
        preferredCleanerId={data.selectedId}
        suggestedSlot={data.suggestedSlot}
      />

      <BlockTimeSheet
        open={!!blockSheet}
        blockId={blockSheet?.id ?? null}
        blockType={blockSheet?.type ?? null}
        blockSource={blockSheet?.blockSource ?? null}
        startTime={blockSheet?.start ?? "12:00"}
        endTime={blockSheet?.end ?? "12:30"}
        onClose={() => setBlockSheet(null)}
      />
    </div>
  );
}