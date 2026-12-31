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
    <div className="cipher-card p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="cipher-th">{label}</div>
          <div className="mt-2 cipher-num text-2xl font-black text-[#0F1432]">{value}</div>
        </div>
        {right ? <div className="shrink-0">{right}</div> : null}
      </div>
    </div>
  );
}
