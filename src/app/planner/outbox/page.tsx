import { AppHeader } from "@/components/AppHeader";
import { OutboxView } from "@/components/OutboxView";
import { getOutbox, getPendingShiftChanges } from "@/lib/queries";
import Link from "next/link";

export default async function OutboxPage() {
  const [sent, pending] = await Promise.all([
    getOutbox(),
    getPendingShiftChanges(),
  ]);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-6">
          <Link href="/planner" className="text-sm font-medium text-brand underline">
            ← Päivän suunnittelu
          </Link>
        </div>
        <h1 className="text-2xl font-semibold text-brand">Lähetysjono</h1>
        <p className="mt-2 text-base text-muted">
          Lähetä ilmoitukset vasta kun aikataulu on kunnossa — asiakas ja siivooja erikseen.
        </p>

        <OutboxView sent={sent} pending={pending} />
      </main>
    </>
  );
}