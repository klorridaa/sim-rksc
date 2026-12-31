import * as React from "react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[140px] flex-col items-center justify-center rounded-xl border border-dashed border-[#E8E8F0] bg-[#F6F6FB]/60 px-5 py-6 text-center">
      <div className="mx-auto max-w-sm">
        <h3 className="text-sm font-bold text-[#0F1432]">{title}</h3>
        {description ? <p className="mt-1.5 text-xs font-semibold text-[#6B6B7F]">{description}</p> : null}
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  );
}
