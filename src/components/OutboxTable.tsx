"use client";

import { useState } from "react";
import { formatTimeRange } from "@/lib/format-time";
import { format } from "date-fns";
import { fi } from "date-fns/locale";
import type { getOutbox } from "@/lib/queries";

type Item = Awaited<ReturnType<typeof getOutbox>>[number];
type Filter = "all" | "CUSTOMER" | "CLEANER";

export function OutboxTable({ items }: { items: Item[] }) {
  const [filter, setFilter] = useState<Filter>("all");

  const filtered =
    filter === "all" ? items : items.filter((n) => n.recipientType === filter);

  const tabs: { id: Filter; label: string }[] = [
    { id: "all", label: "Kaikki" },
    { id: "CUSTOMER", label: "Asiakkaat" },
    { id: "CLEANER", label: "Siivoojat" },
  ];

  return (
  <div className="mt-8">
      <div className="mb-4 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`rounded-full px-4 py-2 text-sm font-medium ${
              filter === t.id
                ? "bg-brand text-white"
                : "border-2 border-brand text-brand bg-surface"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-surface shadow-sm">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-[#f0f4ff] text-brand">
            <tr>
              <th className="px-5 py-4 font-semibold">Aika</th>
              <th className="px-5 py-4 font-semibold">Vastaanottaja</th>
              <th className="px-5 py-4 font-semibold">Kanava</th>
              <th className="px-5 py-4 font-semibold">Vuoro</th>
              <th className="px-5 py-4 font-semibold">Viesti</th>
              <th className="px-5 py-4 font-semibold">Vahvistus</th>
              <th className="px-5 py-4 font-semibold">Esikatselu</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((n) => (
              <tr
                key={n.id}
                className={`border-t border-[var(--border)] align-top ${
                  n.recipientType === "CUSTOMER"
                    ? "border-l-4 border-l-[#5b7fd4] bg-[#fafcff]"
                    : "border-l-4 border-l-[#2e6b4e] bg-[#f8fcf9]"
                }`}
              >
                <td className="px-5 py-4 text-brand">
                  {format(n.createdAt, "d.M.yyyy HH:mm", { locale: fi })}
                </td>
                <td className="px-5 py-4">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                      n.recipientType === "CUSTOMER"
                        ? "bg-[#dce6fa] text-[#1a3a8c]"
                        : "bg-[#d4efe0] text-[#1a5c3a]"
                    }`}
                  >
                    {n.recipientType === "CUSTOMER" ? "Asiakas" : "Siivooja"}
                  </span>
                </td>
                <td className="px-5 py-4 text-brand">{n.channel}</td>
                <td className="px-5 py-4 text-brand">
                  {n.shiftChange.shift.customer?.name ?? "Varaslotti"}
                  <br />
                  <span className="text-muted">
                    {formatTimeRange(
                      n.shiftChange.shift.startTime,
                      n.shiftChange.shift.endTime
                    )}
                  </span>
                </td>
                <td className="max-w-xs px-5 py-4 text-muted leading-relaxed">
                  {n.body.length > 100 ? `${n.body.slice(0, 100)}…` : n.body}
                </td>
                <td className="px-5 py-4">
                  {n.recipientType === "CLEANER" ? (
                    n.acknowledgedAt ? (
                      <span className="font-medium text-[#1a5c3a]">Vahvistettu</span>
                    ) : (
                      <span className="font-medium text-amber-800">Odottaa</span>
                    )
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-5 py-4">
                  <a
                    href={`/demo/viesti/${n.previewToken}`}
                    className="font-medium text-brand underline"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Avaa
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length === 0 && (
        <p className="mt-6 text-muted">Ei viestejä tässä suodatuksessa.</p>
      )}
    </div>
  );
}