"use client";

import { useCallback, useSyncExternalStore } from "react";

const STORAGE_KEY = "vuorosuunnittelu.plannerTravelOverride";

const listeners = new Set<() => void>();

function readStored(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function notifyLocal() {
  for (const fn of listeners) fn();
}

export function usePlannerTravelOverride() {
  const enabled = useSyncExternalStore(subscribe, readStored, () => false);

  const setEnabled = useCallback((next: boolean) => {
    try {
      if (next) localStorage.setItem(STORAGE_KEY, "1");
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore quota / private mode
    }
    notifyLocal();
  }, []);

  return { enabled, setEnabled };
}