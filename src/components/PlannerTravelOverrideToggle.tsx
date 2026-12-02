"use client";

type Props = {
  enabled: boolean;
  onChange: (next: boolean) => void;
  showHelper?: boolean;
};

const label = "Tallenna päällekkäisyydestä huolimatta";

export function PlannerTravelOverrideToggle({
  enabled,
  onChange,
  showHelper = false,
}: Props) {
  return (
    <div className="flex flex-col gap-1 text-sm text-brand">
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium">{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={label}
          onClick={() => onChange(!enabled)}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              onChange(!enabled);
            }
          }}
          className={`inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            enabled
              ? "border-brand bg-brand"
              : "border-[var(--border)] bg-[#e5e7eb]"
          }`}
        >
          <span
            className={`pointer-events-none h-6 w-6 rounded-full bg-white shadow transition-transform ${
              enabled ? "translate-x-5" : "translate-x-0"
            }`}
          />
        </button>
        <input
          type="checkbox"
          name="plannerOverride"
          value="on"
          checked={enabled}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
        />
      </div>
      {showHelper && (
        <span className="text-muted">
          Käytä vain jos tallennus estyy päällekkäisten aikojen takia. Lyhyt matkavaroitus aikajanalla ei estä
          tallennusta.
        </span>
      )}
    </div>
  );
}