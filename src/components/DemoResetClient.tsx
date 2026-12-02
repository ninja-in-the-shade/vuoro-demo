"use client";

import { useState } from "react";
import { resetDemoDatabaseAction } from "@/lib/actions/demo-reset-actions";
import { Button, inputClassName } from "@/components/ui";

export function DemoResetClient() {
  const [token, setToken] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!confirm) {
      setError("Vahvista ennen nollausta.");
      return;
    }
    setPending(true);
    const res = await resetDemoDatabaseAction(token);
    setPending(false);
    if (res.ok) {
      setMessage("Demo palautettu alkutilaan. Voit kirjautua uudelleen.");
      setToken("");
      setConfirm(false);
    } else {
      setError(res.error);
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="mt-8 space-y-4">
      <label className="block text-sm">
        <span className="text-slate-700">Nollausavain</span>
        <input
          type="password"
          name="token"
          required
          autoComplete="off"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          className={inputClassName}
        />
      </label>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={confirm}
          onChange={(e) => setConfirm(e.target.checked)}
          className="mt-1"
        />
        <span>
          Ymmärrän, että tämä poistaa kaikki muutokset jaetussa verkko-demossa.
        </span>
      </label>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {message && <p className="text-sm text-green-800">{message}</p>}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Nollataan…" : "Nollaa demo"}
      </Button>
    </form>
  );
}