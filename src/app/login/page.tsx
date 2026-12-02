import { signIn } from "@/auth";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session) {
    redirect(session.user.role === "PLANNER" ? "/planner" : "/cleaner");
  }

  const sp = await searchParams;

  async function login(formData: FormData) {
    "use server";
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const redirectTo = email.includes("suunnittelija") ? "/planner" : "/cleaner";
    try {
      await signIn("credentials", {
        email,
        password,
        redirectTo,
      });
    } catch {
      redirect("/login?error=1");
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4">
      <h1 className="text-2xl font-semibold text-brand">Vuorosuunnittelu</h1>
      <p className="mt-1 text-base text-muted">Demo · kirjautuminen</p>

      <LoginForm action={login} showError={!!sp.error} />
    </main>
  );
}