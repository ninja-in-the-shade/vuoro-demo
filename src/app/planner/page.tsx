import { AppHeader } from "@/components/AppHeader";
import { PlannerClient } from "@/components/PlannerClient";
import {
  getCleaners,
  getCustomers,
  getOpenSickReports,
  getPlannerDay,
  getGlobalPendingNotificationCount,
} from "@/lib/queries";
import { getSickCleanerIds } from "@/lib/domain/sick";
import { DEMO_DATE } from "@/lib/demo-date";
import { Suspense } from "react";

export default async function PlannerPage({
  searchParams,
}: {
  searchParams: Promise<{ cleaner?: string }>;
}) {
  const sp = await searchParams;
  const [data, globalPendingNotificationCount] = await Promise.all([
    getPlannerDay(sp.cleaner),
    getGlobalPendingNotificationCount(),
  ]);
  const customers = await getCustomers();
  const sickReports = await getOpenSickReports();
  const allCleaners = await getCleaners();
  const sickCleanerIds = await getSickCleanerIds(DEMO_DATE);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Suspense fallback={<p>Ladataan…</p>}>
          <PlannerClient
            data={data}
            customers={customers}
            sickReports={sickReports}
            allCleaners={allCleaners}
            sickCleanerIds={sickCleanerIds}
            globalPendingNotificationCount={globalPendingNotificationCount}
          />
        </Suspense>
      </main>
    </>
  );
}