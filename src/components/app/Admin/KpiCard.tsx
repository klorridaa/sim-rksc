import * as React from "react";

type Tone = "navy" | "green" | "red" | "orange";

const toneStyles: Record<Tone, { border: string; iconBg: string; iconText: string; value: string }> = {
  navy: { border: "border-l-slate-800", iconBg: "bg-slate-100", iconText: "text-slate-700", value: "text-slate-900" },
  green: { border: "border-l-emerald-500", iconBg: "bg-emerald-50", iconText: "text-emerald-600", value: "text-slate-900" },
  red: { border: "border-l-rose-500", iconBg: "bg-rose-50", iconText: "text-rose-600", value: "text-slate-900" },
  orange: { border: "border-l-blue-500", iconBg: "bg-blue-50", iconText: "text-blue-600", value: "text-slate-900" },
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
    <div className={`relative overflow-hidden rounded-2xl border border-slate-200 border-l-4 bg-white shadow-sm ${t.border} ${hero ? "p-5 md:p-7" : "p-4 md:p-5"}`}>
      {hero ? <div className="pointer-events-none absolute right-0 top-0 h-28 w-28 rounded-full bg-blue-500/10 blur-2xl" aria-hidden="true" /> : null}
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {icon ? (
              <span className={`inline-flex shrink-0 items-center justify-center rounded-xl ${t.iconBg} ${t.iconText} ${hero ? "size-10" : "size-9"}`}>
                {icon}
              </span>
            ) : null}
            <div className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</div>
          </div>
          <div className={`mt-3 font-bold tracking-tight ${t.value} ${hero ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl"}`} style={{ fontVariantNumeric: "tabular-nums" }}>
            {value}
          </div>
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
    </div>
  );
}
