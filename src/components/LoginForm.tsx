"use client";

import { useState } from "react";
import { Button, inputClassName } from "@/components/ui";

export function LoginForm({
  action,
  showError,
}: {
  action: (formData: FormData) => Promise<void>;
  showError?: boolean;
}) {
  const [email, setEmail] = useState("");

  return (
    <>
      <form action={action} className="mt-8 space-y-4">
        <label className="block text-sm">
          <span className="text-slate-700">Sähköposti</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="off"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClassName}
          />
        </label>
        <label className="block text-sm">
          <span className="text-slate-700">Salasana</span>
          <input
            name="password"
            type="password"
            required
            autoComplete="new-password"
            className={inputClassName}
          />
        </label>
        {showError && (
          <p className="text-sm text-red-600">Virheelliset kirjautumistiedot.</p>
        )}
        <Button type="submit" className="w-full">
          Kirjaudu
        </Button>
      </form>
      <p className="mt-6 text-center text-xs text-muted">
        Tunnukset saat erillisessä ohjeessa demon toimittajalta.
      </p>
    </>
  );
}