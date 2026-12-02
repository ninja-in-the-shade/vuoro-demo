import { prisma } from "@/lib/db";
import { ShiftChangeType, ShiftPlacement, ShiftType } from "@prisma/client";
import { startOfDay } from "date-fns";
import { rebuildBlocksForCleanerDay } from "./rebuild-blocks";
import { cascadeFromBlock, findCleaningBlockId } from "./cascade-day";
import { validateDayBlocks } from "./validate-day";
import { detectChangeReason, type ShiftSnapshot } from "../notifications/change-detection";
import { emitShiftNotifications } from "../notifications/emit-shift-notifications";
import {
  clearUndeliveredShiftChanges,
  findMatchingCancelledShiftIds,
  recordShiftChange,
  shouldRecordCancelNotification,
} from "../notifications/record-shift-change";
import {
  shouldNotifyCustomerChange,
  shouldRecordInsertShiftChange,
} from "../notifications/notify-policy";
import { closeSickReportIfResolved, isCleanerSickOnDay } from "@/lib/domain/sick";
import {
  ensureWorkDayStart,
  syncWorkDayStartAfterTimeEdit,
} from "./day-anchor";
import type { DayWarning } from "./validate-day";
import {
  orderedBlockIdsForDay,
  packDayFromOrder,
} from "./pack-day-from-order";
import { scheduleBlockVisibleForValidation } from "./schedule-block-visibility";

export type ApplyChangeInput =
  | {
      type: "INSERT_CLEANING";
      customerId: string;
      cleanerId: string;
      date: Date;
      startTime: string;
      endTime: string;
      shiftType: ShiftType;
      placement?: ShiftPlacement;
      plannerOverride?: boolean;
    }
  | {
      type: "INSERT_HOLD";
      cleanerId: string;
      date: Date;
      startTime: string;
      endTime: string;
      shiftType: ShiftType;
      plannerOverride?: boolean;
    }
  | {
      type: "UPDATE_CLEANING";
      shiftId: string;
      customerId: string | null;
      cleanerId: string;
      date: Date;
      startTime: string;
      endTime: string;
      shiftType: ShiftType;
      placement: ShiftPlacement;
      plannerOverride?: boolean;
      fromCleanerId?: string;
    }
  | {
      type: "CANCEL";
      shiftId: string;
      plannerOverride?: boolean;
    };

export type ApplyChangeResult =
  | { ok: true; shiftId: string; warnings: string[] }
  | { ok: false; errors: string[]; warnings: string[] };

async function loadShiftContext(shiftId: string) {
  const shift = await prisma.cleaningShift.findUnique({
    where: { id: shiftId },
    include: { customer: true, cleaner: true },
  });
  if (!shift) throw new Error("Vuoroa ei löydy");
  return shift;
}

function blockedSaveMessage(warningObjs: DayWarning[]): string {
  if (warningObjs.some((w) => w.code === "OVERLAP")) {
    return "Tallennus estetty: korjaa päällekkäisyydet ennen tallennusta ja ilmoituksia.";
  }
  return "Tallennus estetty.";
}

async function validateBeforeSave(
  cleanerId: string,
  date: Date,
  plannerOverride?: boolean
): Promise<{ warnings: string[]; blocked: boolean; warningObjs: DayWarning[] }> {
  const dayStart = startOfDay(date);
  const blocks = (
    await prisma.scheduleBlock.findMany({
      where: { cleanerId, date: dayStart, blockType: { not: "TRAVEL" } },
      orderBy: [{ sortOrder: "asc" }, { startTime: "asc" }],
      include: { shift: true },
    })
  ).filter(scheduleBlockVisibleForValidation);
  const warningObjs = await validateDayBlocks(
    blocks.map((b) => ({
      id: b.id,
      blockType: b.blockType,
      startTime: b.startTime,
      endTime: b.endTime,
      fromCustomerId: b.fromCustomerId,
      toCustomerId: b.toCustomerId,
      shiftId: b.shiftId,
      sortOrder: b.sortOrder,
      shift: b.shift
        ? { placement: b.shift.placement, customerId: b.shift.customerId }
        : null,
    }))
  );
  const messages = warningObjs.map((w) => w.message);
  const blocked =
    !plannerOverride && warningObjs.some((w) => w.code === "OVERLAP");
  return { warnings: messages, blocked, warningObjs };
}

function snapshotFromShift(shift: {
  customerId: string | null;
  cleanerId: string;
  startTime: string;
  endTime: string;
  type: ShiftType;
}): ShiftSnapshot {
  return {
    customerId: shift.customerId ?? "",
    cleanerId: shift.cleanerId,
    startTime: shift.startTime,
    endTime: shift.endTime,
    type: shift.type,
  };
}

async function insertShift(
  input: {
    cleanerId: string;
    date: Date;
    startTime: string;
    endTime: string;
    shiftType: ShiftType;
    customerId?: string | null;
    placement: ShiftPlacement;
    plannerOverride?: boolean;
  }
): Promise<ApplyChangeResult> {
  const dayStart = startOfDay(input.date);
  if (await isCleanerSickOnDay(input.cleanerId, dayStart)) {
    return {
      ok: false,
      errors: [
        "Siivooja on sairauspoikkeamassa — vuoroa ei voi kohdistaa hänelle.",
      ],
      warnings: [],
    };
  }

  const shift = await prisma.cleaningShift.create({
    data: {
      customerId: input.placement === "HOLD" ? null : input.customerId,
      cleanerId: input.cleanerId,
      date: dayStart,
      startTime: input.startTime,
      endTime: input.endTime,
      type: input.shiftType,
      placement: input.placement,
      status: "ACTIVE",
    },
  });

  await rebuildBlocksForCleanerDay(input.cleanerId, dayStart);
  const validation = await validateBeforeSave(
    input.cleanerId,
    dayStart,
    input.plannerOverride
  );
  if (validation.blocked) {
    await prisma.cleaningShift.delete({ where: { id: shift.id } });
    await rebuildBlocksForCleanerDay(input.cleanerId, dayStart);
    return {
      ok: false,
      errors: [blockedSaveMessage(validation.warningObjs)],
      warnings: validation.warnings,
    };
  }

  if (input.placement !== "HOLD" && input.customerId) {
    if (!(await shouldRecordInsertShiftChange(input.customerId))) {
      const twinIds = await findMatchingCancelledShiftIds(
        input.cleanerId,
        dayStart,
        input.customerId,
        input.startTime,
        input.endTime
      );
      for (const twinId of twinIds) {
        await clearUndeliveredShiftChanges(twinId);
      }
    } else {
      await recordShiftChange(shift.id, "INSERT", "insert", input);
    }
  }
  await ensureWorkDayStart(input.cleanerId, dayStart, input.startTime);
  await closeSickReportIfResolved(input.cleanerId, dayStart);
  return { ok: true, shiftId: shift.id, warnings: validation.warnings };
}

export async function applyScheduleChange(
  input: ApplyChangeInput
): Promise<ApplyChangeResult> {
  try {
    if (input.type === "INSERT_CLEANING") {
      return insertShift({
        ...input,
        placement: input.placement ?? "CLEANING",
        customerId: input.customerId,
      });
    }

    if (input.type === "INSERT_HOLD") {
      return insertShift({ ...input, placement: "HOLD", customerId: null });
    }

    if (input.type === "UPDATE_CLEANING") {
      const existing = await loadShiftContext(input.shiftId);
      const before = snapshotFromShift(existing);
      let after: ShiftSnapshot = {
        customerId:
          input.placement === "HOLD" ? "" : (input.customerId ?? ""),
        cleanerId: input.cleanerId,
        startTime: input.startTime,
        endTime: input.endTime,
        type: input.shiftType,
      };

      let reason = detectChangeReason(before, after, "UPDATE");
      const noDataChange =
        before.customerId === after.customerId &&
        before.cleanerId === after.cleanerId &&
        before.startTime === after.startTime &&
        before.endTime === after.endTime &&
        before.type === after.type;
      if (noDataChange) {
        return { ok: true, shiftId: input.shiftId, warnings: [] };
      }

      const oldCleanerId = existing.cleanerId;
      const oldDate = existing.date;
      const dayStart = startOfDay(input.date);
      const changeKind: ShiftChangeType =
        existing.cleanerId !== input.cleanerId ? "REASSIGN" : "UPDATE";

      const assigningToSick =
        (await isCleanerSickOnDay(input.cleanerId, dayStart)) &&
        existing.cleanerId !== input.cleanerId;
      if (assigningToSick) {
        return {
          ok: false,
          errors: [
            "Siivooja on sairauspoikkeamassa — vuoroa ei voi kohdistaa hänelle.",
          ],
          warnings: [],
        };
      }

      const snapshot = {
        customerId: existing.customerId,
        cleanerId: existing.cleanerId,
        date: existing.date,
        startTime: existing.startTime,
        endTime: existing.endTime,
        type: existing.type,
        placement: existing.placement,
      };

      await prisma.cleaningShift.update({
        where: { id: input.shiftId },
        data: {
          customerId: input.placement === "HOLD" ? null : input.customerId,
          cleanerId: input.cleanerId,
          date: dayStart,
          startTime: input.startTime,
          endTime: input.endTime,
          type: input.shiftType,
          placement: input.placement,
          status: "ACTIVE",
        },
      });

      let warnings: string[] = [];
      let blocked = false;
      let blockReasonObjs: DayWarning[] = [];

      if (oldCleanerId !== input.cleanerId) {
        await rebuildBlocksForCleanerDay(oldCleanerId, oldDate);
        await rebuildBlocksForCleanerDay(input.cleanerId, dayStart);
        const validation = await validateBeforeSave(
          input.cleanerId,
          dayStart,
          input.plannerOverride
        );
        warnings = validation.warnings;
        blocked = validation.blocked;
        blockReasonObjs = validation.warningObjs;
        if (!blocked) {
          const oldValidation = await validateBeforeSave(
            oldCleanerId,
            oldDate,
            input.plannerOverride
          );
          if (oldValidation.blocked) {
            blocked = true;
            blockReasonObjs = oldValidation.warningObjs;
            warnings = [...warnings, ...oldValidation.warnings];
          }
        }
      } else if (
        before.customerId !== after.customerId ||
        existing.placement !== input.placement
      ) {
        await rebuildBlocksForCleanerDay(input.cleanerId, dayStart);
        const orderedIds = await orderedBlockIdsForDay(
          input.cleanerId,
          dayStart
        );
        const packResult = await packDayFromOrder(
          input.cleanerId,
          dayStart,
          orderedIds,
          {
            plannerOverride: input.plannerOverride,
            excludeNotifyShiftIds: [input.shiftId],
          }
        );
        if (!packResult.ok) {
          await prisma.cleaningShift.update({
            where: { id: input.shiftId },
            data: snapshot,
          });
          await rebuildBlocksForCleanerDay(oldCleanerId, oldDate);
          return {
            ok: false,
            errors: packResult.errors ?? ["Päivän täyttäminen epäonnistui"],
            warnings: packResult.warnings ?? [],
          };
        }
        const packedShift = await prisma.cleaningShift.findUnique({
          where: { id: input.shiftId },
        });
        if (packedShift) {
          after = {
            ...after,
            startTime: packedShift.startTime,
            endTime: packedShift.endTime,
          };
        }
        const validation = await validateBeforeSave(
          input.cleanerId,
          dayStart,
          input.plannerOverride
        );
        warnings = validation.warnings;
        blocked = validation.blocked;
        blockReasonObjs = validation.warningObjs;
      } else if (
        before.startTime !== after.startTime ||
        before.endTime !== after.endTime
      ) {
        const blockId = await findCleaningBlockId(input.shiftId);
        if (blockId) {
          const cascadeResult = await cascadeFromBlock(
            blockId,
            { startTime: input.startTime, endTime: input.endTime },
            input.plannerOverride,
            { excludeNotifyShiftIds: [input.shiftId] }
          );
          warnings = cascadeResult.warnings;
          blocked = cascadeResult.blocked;
          if (blocked) {
            const postCascade = await validateBeforeSave(
              input.cleanerId,
              dayStart,
              input.plannerOverride
            );
            blockReasonObjs = postCascade.warningObjs;
          }
        } else {
          await rebuildBlocksForCleanerDay(input.cleanerId, dayStart);
          const validation = await validateBeforeSave(
            input.cleanerId,
            dayStart,
            input.plannerOverride
          );
          warnings = validation.warnings;
          blocked = validation.blocked;
          blockReasonObjs = validation.warningObjs;
        }
      }

      if (blocked) {
        await prisma.cleaningShift.update({
          where: { id: input.shiftId },
          data: snapshot,
        });
        await rebuildBlocksForCleanerDay(oldCleanerId, oldDate);
        if (oldCleanerId !== input.cleanerId) {
          await rebuildBlocksForCleanerDay(input.cleanerId, dayStart);
        }
        return {
          ok: false,
          errors: [blockedSaveMessage(blockReasonObjs)],
          warnings,
        };
      }

      const holdToClient =
        existing.placement === "HOLD" &&
        input.placement === "CLEANING" &&
        !!input.customerId;

      if (holdToClient && input.customerId) {
        if (!(await shouldRecordInsertShiftChange(input.customerId))) {
          const twinIds = await findMatchingCancelledShiftIds(
            input.cleanerId,
            dayStart,
            input.customerId,
            after.startTime,
            after.endTime
          );
          for (const twinId of twinIds) {
            await clearUndeliveredShiftChanges(twinId);
          }
        } else {
          await recordShiftChange(input.shiftId, "INSERT", "insert", input);
        }
      } else {
        reason = detectChangeReason(before, after, "UPDATE");
        const notifyPayload = {
          ...input,
          fromCleanerId:
            input.fromCleanerId ??
            (changeKind === "REASSIGN" ? existing.cleanerId : undefined),
        };
        if (reason === "customer_change") {
          if (
            input.placement !== "HOLD" &&
            input.customerId &&
            (await shouldNotifyCustomerChange(input.customerId))
          ) {
            await recordShiftChange(
              input.shiftId,
              changeKind,
              "insert",
              notifyPayload
            );
          } else if (input.placement !== "HOLD") {
            await clearUndeliveredShiftChanges(input.shiftId);
          }
        } else if (reason !== "none" && input.placement !== "HOLD") {
          await emitShiftNotifications(
            input.shiftId,
            before,
            after,
            changeKind,
            notifyPayload
          );
        }
      }

      if (
        before.startTime !== after.startTime ||
        before.endTime !== after.endTime
      ) {
        await syncWorkDayStartAfterTimeEdit(
          input.cleanerId,
          dayStart,
          before.startTime,
          after.startTime
        );
      }

      await closeSickReportIfResolved(oldCleanerId, dayStart);
      await closeSickReportIfResolved(input.cleanerId, dayStart);
      return { ok: true, shiftId: input.shiftId, warnings };
    }

    if (input.type === "CANCEL") {
      const shift = await loadShiftContext(input.shiftId);
      const recordCancel = await shouldRecordCancelNotification(
        input.shiftId,
        shift
      );
      await clearUndeliveredShiftChanges(input.shiftId);
      if (recordCancel) {
        await recordShiftChange(input.shiftId, "CANCEL", "cancel", input);
      }
      await prisma.cleaningShift.update({
        where: { id: input.shiftId },
        data: { status: "CANCELLED" },
      });
      await rebuildBlocksForCleanerDay(shift.cleanerId, shift.date);
      await closeSickReportIfResolved(shift.cleanerId, shift.date);
      return { ok: true, shiftId: input.shiftId, warnings: [] };
    }

    return { ok: false, errors: ["Tuntematon toiminto"], warnings: [] };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Virhe tallennuksessa";
    return { ok: false, errors: [message], warnings: [] };
  }
}