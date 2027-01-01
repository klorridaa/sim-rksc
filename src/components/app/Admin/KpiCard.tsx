import * as React from "react";

type Tone = "navy" | "green" | "red" | "orange";

const toneStyles: Record<Tone, { border: string; iconBg: string; iconText: string; value: string }> = {
  navy: { border: "border-l-primary", iconBg: "bg-primary/8", iconText: "text-primary", value: "text-primary" },
  green: { border: "border-l-emerald-500", iconBg: "bg-emerald-500/10", iconText: "text-emerald-600", value: "text-primary" },
  red: { border: "border-l-destructive", iconBg: "bg-destructive/8", iconText: "text-destructive", value: "text-primary" },
  orange: { border: "border-l-accent", iconBg: "bg-accent/15", iconText: "text-accent-foreground/80", value: "text-primary" },
};

export function KpiCard({
  label,
  value,
  right,
  icon,
  tone = "navy",
  hero = false,
}: {
  label: string;
  value: string;
  right?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: Tone;
  hero?: boolean;
}) {
  const t = toneStyles[tone];
  return (
    <div className={`cipher-card relative overflow-hidden border-l-4 ${t.border} ${hero ? "p-5 md:p-7" : "p-4 md:p-5"} ${hero ? "bg-[linear-gradient(135deg,var(--color-base)_0%,color-mix(in srgb, var(--accent) 8%, white)_100%)]" : ""}`}>
      {hero ? <div className="pointer-events-none absolute right-0 top-0 h-24 w-24 rounded-full bg-accent/10 blur-2xl" aria-hidden="true" /> : null}
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {icon ? (
              <span className={`inline-flex shrink-0 items-center justify-center rounded-[8px] ${t.iconBg} ${t.iconText} ${hero ? "size-10" : "size-8"}`}>
                {icon}
              </span>
            ) : null}
            <div className="cipher-th">{label}</div>
          </div>
          <div className={`mt-3 cipher-num font-black tracking-[-0.03em] ${t.value} ${hero ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl"}`}>
            {value}
          </div>
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
    </div>
  );
}
