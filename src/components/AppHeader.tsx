import { auth, signOut } from "@/auth";
import Link from "next/link";
import { Button } from "@/components/ui";

export async function AppHeader() {
  const session = await auth();
  if (!session) return null;

  return (
    <header className="border-b border-[var(--border)] bg-surface shadow-sm">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6">
        <Link
          href={session.user.role === "PLANNER" ? "/planner" : "/cleaner"}
          className="shrink-0 text-lg font-semibold text-brand"
        >
          Vuorosuunnittelu
        </Link>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
          <span className="min-w-0 break-words">
            {session.user.name} ·{" "}
            {session.user.role === "PLANNER" ? "Työvuorosuunnittelija" : "Siivooja"}
          </span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
            className="shrink-0"
          >
            <Button type="submit" variant="ghost">
              Kirjaudu ulos
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}