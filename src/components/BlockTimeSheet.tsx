"use client";

import { useState } from "react";
import type { BlockType } from "@prisma/client";
import { removeDayBlockAction, updateBlockTimesAction } from "@/lib/actions/block-actions";
import { Button } from "@/components/ui";
import { TimeInput } from "@/components/TimeInput";
import { useRouter } from "next/navigation";
import { PlannerTravelOverrideToggle } from "@/components/PlannerTravelOverrideToggle";
import { usePlannerTravelOverride } from "@/hooks/usePlannerTravelOverride";

const titles: Record<BlockType, string> = {
  LUNCH: "Lounas",
  TRAVEL: "Siirtymä",
  CLEANING: "Siivous",
};

/** Option A: only edit lounas blocks here (no siirtymä rows). */

export function BlockTimeSheet({
  open,
  blockId,
  blockType,
  startTime,
  endTime,
  onClose,
}: {
  open: boolean;
  blockId: string | null;
  blockType: BlockType | null;
  blockSource?: import("@prisma/client").BlockSource | null;
  startTime: string;
  endTime: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const { enabled: plannerOverride, setEnabled: setPlannerOverride } =
    usePlannerTravelOverride();

  if (!open || !blockId || !blockType || blockType !== "LUNCH") return null;

  const canRemove = true;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    const start = formData.get("startTime") as string;
    const end = formData.get("endTime") as string;
    const override = formData.get("plannerOverride") === "on";
    const result = await updateBlockTimesAction(blockId!, start, end, override);
    setPending(false);
    if (result.ok) {
      setWarnings(result.warnings ?? []);
      onClose();
      router.refresh();
    } else {
      setError(result.errors?.join(" ") ?? "Tallennus epäonnistui");
      setWarnings(result.warnings ?? []);
    }
  }

  async function handleRemove() {
    if (!blockId) return;
    setPending(true);
    setError(null);
    const result = await removeDayBlockAction(blockId);
    setPending(false);
    if (result.ok) {
      onClose();
      router.refresh();
    } else {
      setError(result.errors?.join(" ") ?? "Poisto epäonnistui");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-md rounded-xl bg-surface p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-brand">Muokkaa: {titles[blockType]}</h2>
        <p className="mt-1 text-sm text-muted">
          Tallennuksen jälkeen myöhemmät slotit päivittyvät automaattisesti.
        </p>
        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          <label className="block text-sm font-medium text-brand">
            Alku
            <TimeInput name="startTime" required defaultValue={startTime} />
          </label>
          <label className="block text-sm font-medium text-brand">
            Loppu
            <TimeInput name="endTime" required defaultValue={endTime} />
          </label>
          <PlannerTravelOverrideToggle
            enabled={plannerOverride}
            onChange={setPlannerOverride}
          />
          {error && <p className="text-sm text-red-700">{error}</p>}
          {warnings.length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-sm text-amber-900">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button type="submit" disabled={pending}>
              Tallenna
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              Sulje
            </Button>
            {canRemove && (
              <Button
                type="button"
                variant="danger"
                disabled={pending}
                onClick={() => void handleRemove()}
              >
                Poista
              </Button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}