"use client";

import { useEffect, useRef, useState } from "react";
import type { Customer, User, CleaningShift, ShiftPlacement } from "@prisma/client";
import { submitVuoroAction, type DaySlotType } from "@/lib/actions/schedule-actions";
import {
  suggestNextDaySlotAction,
  suggestSlotForCleanerAction,
} from "@/lib/actions/slot-actions";
import { Button, inputClassName } from "@/components/ui";
import { TimeInput } from "@/components/TimeInput";
import { PlannerTravelOverrideToggle } from "@/components/PlannerTravelOverrideToggle";
import { usePlannerTravelOverride } from "@/hooks/usePlannerTravelOverride";
import { durationMinutes, snapTimeToScheduleStep } from "@/lib/time";

type ShiftWithRel = CleaningShift & {
  customer: Customer | null;
  cleaner: User;
};

type ManualBlockEdit = {
  id: string;
  blockType: "LUNCH";
  startTime: string;
  endTime: string;
  cleanerId: string;
};

export function VuoroFormSheet({
  open,
  onClose,
  customers,
  cleaners,
  shift,
  manualBlock,
  preferredCleanerId,
  suggestedSlot,
  sickCleanerIds = [],
}: {
  open: boolean;
  onClose: () => void;
  customers: Customer[];
  cleaners: User[];
  sickCleanerIds?: string[];
  shift?: ShiftWithRel | null;
  manualBlock?: ManualBlockEdit | null;
  preferredCleanerId?: string;
  suggestedSlot?: { startTime: string; endTime: string };
}) {
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [slotType, setSlotType] = useState<DaySlotType>("CLEANING");
  const [placement, setPlacement] = useState<ShiftPlacement>("CLEANING");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");
  const [cleanerId, setCleanerId] = useState<string | undefined>(undefined);
  const [customerId, setCustomerId] = useState<string | undefined>(undefined);
  const { enabled: plannerOverride, setEnabled: setPlannerOverride } =
    usePlannerTravelOverride();
  const prevCustomerIdRef = useRef<string | undefined>(undefined);

  const defaultCleanerId = manualBlock
    ? manualBlock.cleanerId
    : shift
      ? shift.cleanerId && cleaners.some((c) => c.id === shift.cleanerId)
        ? shift.cleanerId
        : cleaners[0]?.id
      : preferredCleanerId && cleaners.some((c) => c.id === preferredCleanerId)
        ? preferredCleanerId
        : cleaners[0]?.id;

  const selectedCleanerId = cleanerId ?? defaultCleanerId;
  const cleanerIsSick =
    !!selectedCleanerId && sickCleanerIds.includes(selectedCleanerId);
  const selectedCustomerId =
    customerId ?? shift?.customerId ?? customers[0]?.id ?? "";

  useEffect(() => {
    if (!open) return;
    if (manualBlock) {
      setSlotType(manualBlock.blockType);
      setStartTime(manualBlock.startTime);
      setEndTime(manualBlock.endTime);
      setPlacement("CLEANING");
    } else if (shift) {
      setSlotType(shift.placement === "HOLD" ? "HOLD" : "CLEANING");
      setPlacement(shift.placement);
      setStartTime(shift.startTime);
      setEndTime(shift.endTime);
    } else {
      setSlotType("CLEANING");
      setPlacement("CLEANING");
      const start = suggestedSlot?.startTime ?? "08:00";
      const end = suggestedSlot?.endTime ?? "10:00";
      setStartTime(start);
      setEndTime(end);
      setCustomerId(customers[0]?.id);
    }
    setCleanerId(undefined);
    if (shift) setCustomerId(shift.customerId ?? undefined);
  }, [open, shift?.id, manualBlock?.id, manualBlock, shift, suggestedSlot, customers]);

  useEffect(() => {
    if (!open || shift || manualBlock) return;
    if (!selectedCleanerId) return;
    let cancelled = false;
    const dur = Math.max(15, durationMinutes(startTime, endTime) || 120);
    void suggestNextDaySlotAction(
      selectedCleanerId,
      slotType,
      slotType === "CLEANING" ? selectedCustomerId : null,
      dur
    ).then((res) => {
      if (cancelled || !res.ok) return;
      setStartTime(snapTimeToScheduleStep(res.startTime));
      setEndTime(snapTimeToScheduleStep(res.endTime));
    });
    return () => {
      cancelled = true;
    };
  }, [
    open,
    shift,
    manualBlock,
    selectedCleanerId,
    slotType,
    selectedCustomerId,
  ]);

  const editingHoldShift = !!shift && shift.placement === "HOLD";

  useEffect(() => {
    if (slotType === "HOLD") {
      setPlacement("HOLD");
      if (editingHoldShift) setCustomerId(undefined);
    } else if (slotType === "CLEANING") setPlacement("CLEANING");
  }, [slotType, editingHoldShift]);

  async function applySlotSuggestion(
    targetCleanerId: string,
    customerId: string | null | undefined
  ) {
    const res = await suggestSlotForCleanerAction(
      targetCleanerId,
      startTime,
      endTime,
      customerId
    );
    if (res.ok) {
      setStartTime(res.startTime);
      setEndTime(res.endTime);
    }
  }

  useEffect(() => {
    if (!open || !cleanerId || !shift) return;
    if (slotType !== "CLEANING" && slotType !== "HOLD") return;
    if (shift.cleanerId === cleanerId) return;
    void applySlotSuggestion(
      cleanerId,
      slotType === "HOLD" ? null : shift.customerId
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cleanerId, open, slotType]);

  useEffect(() => {
    if (!open) {
      prevCustomerIdRef.current = undefined;
      return;
    }
    if (slotType !== "CLEANING" || !shift) return;
    if (!selectedCleanerId) return;

    const prev = prevCustomerIdRef.current;
    prevCustomerIdRef.current = selectedCustomerId;

    if (prev === undefined || prev === selectedCustomerId) return;

    void applySlotSuggestion(selectedCleanerId, selectedCustomerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, slotType, shift, selectedCustomerId, selectedCleanerId]);

  if (!open) return null;

  const editing = !!(shift || manualBlock);
  const isShiftForm = slotType === "CLEANING" || slotType === "HOLD";

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setWarnings([]);
    const formData = new FormData(e.currentTarget);
    const result = await submitVuoroAction(formData);
    setPending(false);
    if (result.ok) {
      setWarnings(result.warnings ?? []);
      onClose();
    } else {
      setError(result.errors?.join(" ") ?? "Tallennus epäonnistui");
      setWarnings(result.warnings ?? []);
    }
  }

  async function executeCancel() {
    if (!shift) return;
    setConfirmCancelOpen(false);
    setPending(true);
    const formData = new FormData();
    formData.set("action", "cancel");
    formData.set("shiftId", shift.id);
    const result = await submitVuoroAction(formData);
    setPending(false);
    if (result.ok) onClose();
    else setError(result.errors?.join(" ") ?? "Peruutus epäonnistui");
  }

  async function executeDeleteBlock() {
    if (!manualBlock) return;
    setPending(true);
    const formData = new FormData();
    formData.set("action", "deleteBlock");
    formData.set("blockId", manualBlock.id);
    const result = await submitVuoroAction(formData);
    setPending(false);
    if (result.ok) onClose();
    else setError(result.errors?.join(" ") ?? "Poisto epäonnistui");
  }

  const assignHold = !!shift && shift.placement === "HOLD";

  const title = editing
    ? manualBlock
      ? "Muokkaa lounasta"
      : assignHold && slotType === "CLEANING"
        ? "Kohdista asiakas varaslottiin"
        : assignHold
          ? "Varaslotti"
          : "Muokkaa vuoroa"
    : "Lisää päivään";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        className="relative w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"
        role="dialog"
        aria-labelledby="vuoro-title"
      >
        <h2 id="vuoro-title" className="text-lg font-semibold text-brand">
          {title}
        </h2>
        {assignHold && slotType === "HOLD" && (
          <p className="mt-1 text-sm text-muted">
            Vaihda tyypiksi Siivousvuoro kohdistaaksesi asiakkaan.
          </p>
        )}
        {assignHold && slotType === "CLEANING" && (
          <p className="mt-1 text-sm text-muted">
            Valitse asiakas — varaslotti muuttuu siivousvuoroksi.
          </p>
        )}
        <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
          {shift && <input type="hidden" name="shiftId" value={shift.id} />}
          {manualBlock && <input type="hidden" name="blockId" value={manualBlock.id} />}
          <input type="hidden" name="action" value="save" />
          <input type="hidden" name="slotType" value={slotType} />
          <input type="hidden" name="placement" value={placement} />

          <label className="block text-sm">
            <span className="text-slate-700">Tyyppi</span>
            <select
              value={slotType}
              disabled={editing && !assignHold}
              onChange={(e) => setSlotType(e.target.value as DaySlotType)}
              className={inputClassName}
            >
              <option value="CLEANING">Siivousvuoro</option>
              <option value="HOLD">Varaslotti / täyte</option>
              <option value="LUNCH">Lounas</option>
            </select>
          </label>

          {slotType === "CLEANING" && isShiftForm && (
            <label className="block text-sm">
              <span className="text-slate-700">Asiakas</span>
              <select
                name="customerId"
                value={selectedCustomerId}
                onChange={(e) => setCustomerId(e.target.value)}
                required
                className={inputClassName}
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block text-sm">
            <span className="text-slate-700">Siivooja</span>
            <select
              name="cleanerId"
              value={selectedCleanerId}
              onChange={(e) => setCleanerId(e.target.value)}
              disabled={!!manualBlock}
              required
              className={inputClassName}
            >
              {cleaners.map((c) => {
                const sick = sickCleanerIds.includes(c.id);
                return (
                  <option key={c.id} value={c.id} disabled={sick}>
                    {c.name}
                    {sick ? " · sairas" : ""}
                  </option>
                );
              })}
            </select>
            {cleanerIsSick && !shift && !manualBlock && (
              <p className="mt-1 text-xs font-medium text-red-700">
                Siivooja on sairas tänään — tallennus ei käytettävissä.
              </p>
            )}
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-slate-700">Alku</span>
              <TimeInput
                name="startTime"
                required
                value={startTime}
                onValueChange={setStartTime}
                defaultValue={startTime}
              />
            </label>
            <label className="block text-sm">
              <span className="text-slate-700">Loppu</span>
              <TimeInput
                name="endTime"
                required
                value={endTime}
                onValueChange={setEndTime}
                defaultValue={endTime}
              />
            </label>
          </div>

          {isShiftForm && (
            <label className="block text-sm">
              <span className="text-slate-700">Vuoron tyyppi</span>
              <select
                name="shiftType"
                defaultValue={shift?.type ?? "HOURLY"}
                className={inputClassName}
              >
                <option value="HOURLY">Tuntisiivous</option>
                <option value="PACKAGE">Pakettisiivous</option>
              </select>
            </label>
          )}

          {isShiftForm && (
            <PlannerTravelOverrideToggle
              enabled={plannerOverride}
              onChange={setPlannerOverride}
              showHelper
            />
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}
          {warnings.length > 0 && (
            <ul className="list-disc space-y-1 pl-4 text-sm text-amber-800">
              {warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          )}

          {cleanerIsSick && (
            <p className="text-sm font-medium text-red-700">
              Siivooja on sairas tänään — tallennus ei käytettävissä.
            </p>
          )}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button
              type="submit"
              disabled={pending || cleanerIsSick}
              className={
                cleanerIsSick
                  ? "disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 disabled:opacity-100 disabled:shadow-none hover:disabled:bg-slate-200"
                  : undefined
              }
            >
              {pending ? "Tallennetaan…" : "Tallenna"}
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              Sulje
            </Button>
            {shift && isShiftForm && (
              <Button
                type="button"
                variant="danger"
                onClick={() => setConfirmCancelOpen(true)}
                disabled={pending}
              >
                Peruuta vuoro
              </Button>
            )}
            {manualBlock && (
              <Button
                type="button"
                variant="danger"
                onClick={executeDeleteBlock}
                disabled={pending}
              >
                Poista lohko
              </Button>
            )}
          </div>
        </form>

        {confirmCancelOpen && (
          <div
            className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/50 p-4"
            role="alertdialog"
            aria-labelledby="cancel-title"
          >
            <div className="w-full max-w-sm rounded-lg bg-white p-5 shadow-lg">
              <h3 id="cancel-title" className="text-base font-semibold text-brand">
                Peruutetaanko vuoro?
              </h3>
              <p className="mt-2 text-sm text-muted">
                Vuoro merkitään perutuksi. Ilmoitus lähetetään lähetysjonosta.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button type="button" variant="danger" onClick={executeCancel} disabled={pending}>
                  Kyllä, peruuta
                </Button>
                <Button type="button" variant="ghost" onClick={() => setConfirmCancelOpen(false)}>
                  Ei
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}