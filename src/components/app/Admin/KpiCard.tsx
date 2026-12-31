import * as React from "react";

export function KpiCard({
  label,
  value,
  right,
}: {
  label: string;
  value: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="cipher-card p-4 md:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="cipher-th">{label}</div>
          <div className="mt-2 cipher-num text-xl font-black text-[#0F1432] sm:text-2xl">{value}</div>
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
    </div>
  );
}
