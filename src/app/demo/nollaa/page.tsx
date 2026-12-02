import { DemoResetClient } from "@/components/DemoResetClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Demo-nollaus",
  robots: "noindex, nofollow",
};

export default function DemoResetPage() {
  const enabled = process.env.DEMO_RESET_ENABLED === "true";
  if (!enabled) {
    return (
      <main className="mx-auto max-w-md px-6 py-16 text-center text-sm text-muted">
        <p>Sivu ei ole käytössä.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-xl font-semibold text-brand">Nollaa demo-tiedot</h1>
      <p className="mt-3 text-sm text-muted leading-relaxed">
        Palauttaa kaiken jaetun demon alkutilaan (seed). Vaikuttaa kaikkiin käyttäjiin
        samanaikaisesti.
      </p>
      <DemoResetClient />
    </main>
  );
}