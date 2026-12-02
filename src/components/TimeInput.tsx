"use client";

import { useRef, useState } from "react";
import { formatClock } from "@/lib/format-time";
import { inputClassName } from "@/components/ui";
import { normalizeTimeInput } from "@/lib/parse-time-input";
import { minutesToTime, snapTimeToScheduleStep, timeToMinutes } from "@/lib/time";

const NUDGE_MINUTES = 5;

export function TimeInput({
  name,
  defaultValue,
  required,
  value: controlledValue,
  onValueChange,
}: {
  name: string;
  defaultValue: string;
  required?: boolean;
  value?: string;
  onValueChange?: (v: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [internal, setInternal] = useState(() => formatClock(defaultValue));
  const value = controlledValue !== undefined ? formatClock(controlledValue) : internal;

  function setValue(next: string) {
    const formatted = formatClock(snapTimeToScheduleStep(next));
    if (onValueChange) onValueChange(formatted);
    else setInternal(formatted);
  }

  function commitFromField(raw: string) {
    const next = normalizeTimeInput(raw, value);
    setValue(next);
    if (inputRef.current) inputRef.current.value = next;
  }

  function nudge(deltaMinutes: number) {
    const base = value || "08:00";
    const next = minutesToTime(timeToMinutes(base) + deltaMinutes);
    setValue(next);
    if (inputRef.current) inputRef.current.value = next;
  }

  return (
    <>
      <input type="hidden" name={name} value={value} required={required} />
      <input
        ref={inputRef}
        type="time"
        step={300}
        lang="en-GB"
        required={required}
        value={value}
        onChange={(e) => commitFromField(e.target.value)}
        onBlur={(e) => commitFromField(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            nudge(NUDGE_MINUTES);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            nudge(-NUDGE_MINUTES);
          }
        }}
        className={`${inputClassName} w-full`}
        aria-label="Kellonaika"
      />
    </>
  );
}