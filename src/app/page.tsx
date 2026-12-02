import { auth } from "@/auth";
import { redirect } from "next/navigation";

export default async function Home() {
  const session = await auth();
  if (!session) redirect("/login");
  redirect(session.user.role === "PLANNER" ? "/planner" : "/cleaner");
}