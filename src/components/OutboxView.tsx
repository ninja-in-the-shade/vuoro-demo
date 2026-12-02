"use client";

import { useState } from "react";
import { OutboxTable } from "@/components/OutboxTable";
import { PendingNotificationsPanel } from "@/components/PendingNotificationsPanel";
import type { getOutbox, getPendingShiftChanges } from "@/lib/queries";

type SentItem = Awaited<ReturnType<typeof getOutbox>>[number];
type PendingRow = Awaited<ReturnType<typeof getPendingShiftChanges>>[number];

export function OutboxView({
  sent,
  pending,
}: {
  sent: SentItem[];
  pending: PendingRow[];
}) {
  const [tab, setTab] = useState<"pending" | "sent">(
    pending.length > 0 ? "pending" : "sent"
  );

  return (
    <div>
      <div className="mt-6 flex gap-2">
        <button
          type="button"
          onClick={() => setTab("pending")}
          className={`rounded-full px-4 py-2 text-sm font-medium ${
            tab === "pending"
              ? "bg-brand text-white"
              : "border-2 border-brand text-brand"
          }`}
        >
          Odottavat ({pending.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("sent")}
          className={`rounded-full px-4 py-2 text-sm font-medium ${
            tab === "sent"
              ? "bg-brand text-white"
              : "border-2 border-brand text-brand"
          }`}
        >
          Lähetetyt
        </button>
      </div>

      {tab === "pending" ? (
        <PendingNotificationsPanel rows={pending} />
      ) : (
        <OutboxTable items={sent} />
      )}
    </div>
  );
}