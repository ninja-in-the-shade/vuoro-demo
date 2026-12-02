"use client";

import { DayTimeline } from "@/components/DayTimeline";
import { Button } from "@/components/ui";
import type { getCleanerDay } from "@/lib/queries";
import { formatDemoDateFi } from "@/lib/demo-date";
import { acknowledgeNotification } from "@/lib/actions/ack-actions";
import { reportSick } from "@/lib/actions/sick-actions";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatTimeRange } from "@/lib/format-time";

type CleanerData = Awaited<ReturnType<typeof getCleanerDay>>;

export function CleanerClient({ data }: { data: CleanerData }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [sickSubmitted, setSickSubmitted] = useState(!!data.sickReport);
  const [ackedIds, setAckedIds] = useState<Set<string>>(new Set());

  const visibleNotifications = data.pendingNotifications.filter(
    (n) => !ackedIds.has(n.id)
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-brand">Oma päivä</h1>
        <p className="mt-1 text-base text-muted">Tiistai {formatDemoDateFi()}</p>
      </div>

      {data.sickReport && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4">
          <p className="font-semibold text-red-900">Sairasloma</p>
          <p className="mt-1 text-sm text-brand">
            Olet ilmoittanut sairaaksi {formatDemoDateFi()}. Tiimi hoitaa vuorosi — sinulle
            ei näy tänään varattuja siivousvuoroja.
          </p>
        </div>
      )}

      {data.transferredShifts.length > 0 && (
        <div className="rounded-xl border border-[var(--border)] bg-surface p-5">
          <h2 className="font-semibold text-brand">Siirretty tuuraajalle</h2>
          <ul className="mt-3 space-y-2 text-sm text-brand">
            {data.transferredShifts.map((c) => (
              <li key={c.id}>
                {c.shift.customer?.name ?? "—"} ·{" "}
                {formatTimeRange(c.shift.startTime, c.shift.endTime)} →{" "}
                {c.shift.cleaner.name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button
        type="button"
        variant="ghost"
        disabled={busy || sickSubmitted || isPending}
        onClick={async () => {
          setBusy(true);
          const res = await reportSick();
          if (res.ok) setSickSubmitted(true);
          setBusy(false);
          startTransition(() => router.refresh());
        }}
      >
        {sickSubmitted ? "Sairausilmoitus lähetetty" : "Ilmoita sairaus (tänään)"}
      </Button>

      <div
        className={`rounded-xl border border-[#c5d4f0] bg-[#f5f8ff] p-5 ${
          visibleNotifications.length > 0 ? "min-h-[240px]" : ""
        }`}
      >
        <h2 className="font-semibold text-brand">Vahvistettavat tiedonannot</h2>
        <div
          className={`mt-3 ${visibleNotifications.length > 0 ? "min-h-[160px]" : ""}`}
        >
          {visibleNotifications.length > 0 ? (
            <ul className="space-y-4">
              {visibleNotifications.map((n) => (
                <li
                  key={n.id}
                  className="rounded-lg border border-[var(--border)] bg-surface p-4"
                >
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-brand">
                    {n.body}
                  </p>
                  <Button
                    type="button"
                    className="mt-3"
                    disabled={isPending}
                    onClick={() => {
                      setAckedIds((prev) => new Set(prev).add(n.id));
                      void acknowledgeNotification(n.id);
                    }}
                  >
                    Vahvista tiedonanto
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm font-medium text-brand">
              {data.sickReport
                ? "Ei tiedonantoja sairauspäivänä."
                : data.notificationHistoryToday === 0
                  ? "Ei tiedonantoja tänään."
                  : data.pendingNotifications.length === 0 && ackedIds.size === 0
                    ? "Ei odottavia tiedonantoja."
                    : "Kaikki tiedonannot vahvistettu."}
            </p>
          )}
        </div>
      </div>

      {!data.sickReport && (
        <DayTimeline
          blocks={data.blocks.map((b) => ({
            id: b.id,
            blockType: b.blockType,
            startTime: b.startTime,
            endTime: b.endTime,
            shift: b.shift
              ? {
                  id: b.shift.id,
                  customer: b.shift.customer,
                  type: b.shift.type,
                  status: b.shift.status,
                }
              : null,
          }))}
        />
      )}
    </div>
  );
}