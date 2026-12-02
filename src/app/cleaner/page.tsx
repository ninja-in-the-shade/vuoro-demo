import { AppHeader } from "@/components/AppHeader";
import { CleanerClient } from "@/components/CleanerClient";
import { auth } from "@/auth";
import { getCleanerDay } from "@/lib/queries";
import { redirect } from "next/navigation";

export default async function CleanerPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const data = await getCleanerDay(session.user.id);

  return (
    <>
      <AppHeader />
      <main className="mx-auto max-w-3xl px-4 py-8">
        <CleanerClient data={data} />
      </main>
    </>
  );
}