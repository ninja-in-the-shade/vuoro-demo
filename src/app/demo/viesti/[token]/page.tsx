import { getNotificationByToken } from "@/lib/queries";
import { notFound } from "next/navigation";

export default async function ViestiPreviewPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const notification = await getNotificationByToken(token);
  if (!notification) notFound();

  const isSms = notification.channel === "SMS";

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
        Demo · {isSms ? "SMS-esikatselu" : "Sähköposti-esikatselu"}
      </p>
      <div
        className={`mt-4 rounded-xl border p-6 shadow-sm ${
          isSms ? "border-slate-300 bg-slate-50 font-mono text-sm" : "border-slate-200 bg-white"
        }`}
      >
        <p className="whitespace-pre-wrap text-slate-900">{notification.body}</p>
      </div>
      <p className="mt-4 text-xs text-slate-500">
        Vastaanottaja: {notification.recipientType === "CUSTOMER" ? "Asiakas" : "Siivooja"}
      </p>
    </main>
  );
}