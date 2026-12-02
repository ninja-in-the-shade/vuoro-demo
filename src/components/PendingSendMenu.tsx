"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";

type Props = {
  disabled: boolean;
  canCustomer: boolean;
  canCleaner: boolean;
  canBoth: boolean;
  onCustomer: () => void;
  onCleaner: () => void;
  onBoth: () => void;
};

export function PendingSendMenu({
  disabled,
  canCustomer,
  canCleaner,
  canBoth,
  onCustomer,
  onCleaner,
  onBoth,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  if (!canCustomer && !canCleaner && !canBoth) return null;

  return (
    <div className="relative" ref={rootRef}>
      <Button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        Lähetä ▾
      </Button>
      {open && (
        <ul
          role="menu"
          className="absolute right-0 z-10 mt-1 min-w-[11rem] rounded-lg border border-[var(--border)] bg-white py-1 shadow-lg"
        >
          {canCustomer && (
            <li role="none">
              <button
                type="button"
                role="menuitem"
                className="w-full px-4 py-2 text-left text-sm text-brand hover:bg-[#eef2fb]"
                onClick={() => {
                  setOpen(false);
                  onCustomer();
                }}
              >
                Asiakkaalle
              </button>
            </li>
          )}
          {canCleaner && (
            <li role="none">
              <button
                type="button"
                role="menuitem"
                className="w-full px-4 py-2 text-left text-sm text-brand hover:bg-[#eef2fb]"
                onClick={() => {
                  setOpen(false);
                  onCleaner();
                }}
              >
                Siivoojalle
              </button>
            </li>
          )}
          {canBoth && (
            <li role="none">
              <button
                type="button"
                role="menuitem"
                className="w-full px-4 py-2 text-left text-sm text-brand hover:bg-[#eef2fb]"
                onClick={() => {
                  setOpen(false);
                  onBoth();
                }}
              >
                Molemmille
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}