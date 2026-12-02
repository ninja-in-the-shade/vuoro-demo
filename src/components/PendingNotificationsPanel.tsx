"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatTimeRange } from "@/lib/format-time";
import { format } from "date-fns";
import { fi } from "date-fns/locale";
import type { getPendingShiftChanges } from "@/lib/queries";
import {
  sendAllForShiftChangeAction,
  sendShiftChangeAudienceAction,
} from "@/lib/actions/notify-actions";
import { PendingSendMenu } from "@/components/PendingSendMenu";

type PendingRow = Awaited<ReturnType<typeof getPendingShiftChanges>>[number];

const reasonFi: Record<string, string> = {
  cancel: "Peruutus",
  insert: "Uusi vuoro",
  start_time: "Alkuaika",
  end_time: "Loppuaika",
  cleaner_reassign: "Siirto",
  customer_change: "Asiakasvaihto",
  none: "—",
};

export function PendingNotificationsPanel({ rows }: { rows: PendingRow[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(
    id: string,
    fn: () => Promise<{ ok: boolean; error?: string }>
  ) {
    setBusyId(id);
    setError(null);
    const res = await fn();
    setBusyId(null);
    if (!res.ok) setError(res.error ?? "Lähetys epäonnistui");
    else router.refresh();
  }

  if (rows.length === 0) {
    return (
      <p className="mt-4 text-sm text-muted">Ei odottavia ilmoituksia.</p>
    );
  }

  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-muted">
        Näytetään viimeisin lähettämätön muutos kullekin vuorolle.
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li
            key={row.id}
            className="rounded-xl border border-[var(--border)] bg-surface p-4 text-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-brand">
                  {row.shift.customer?.name ?? "Varaslotti"} ·{" "}
                  {row.shift.cleaner.name}
                </p>
                <p className="mt-1 text-muted">
                  {formatTimeRange(row.shift.startTime, row.shift.endTime)} ·{" "}
                  {reasonFi[row.notifyReason] ?? row.notifyReason}
                </p>
                <p className="text-xs text-muted">
                  Tallennettu{" "}
                  {format(row.createdAt, "d.M. HH:mm", { locale: fi })}
                </p>
              </div>
              <PendingSendMenu
                disabled={busyId === row.id}
                canCustomer={Boolean(
                  row.audience.customer && !row.customerNotifiedAt
                )}
                canCleaner={Boolean(
                  row.audience.cleaner && !row.cleanerNotifiedAt
                )}
                canBoth={Boolean(
                  row.audience.customer &&
                    !row.customerNotifiedAt &&
                    row.audience.cleaner &&
                    !row.cleanerNotifiedAt
                )}
                onCustomer={() =>
                  send(row.id, () =>
                    sendShiftChangeAudienceAction(row.id, "CUSTOMER")
                  )
                }
                onCleaner={() =>
                  send(row.id, () =>
                    sendShiftChangeAudienceAction(row.id, "CLEANER")
                  )
                }
                onBoth={() =>
                  send(row.id, () => sendAllForShiftChangeAction(row.id))
                }
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}