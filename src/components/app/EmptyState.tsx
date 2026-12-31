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
    <div className="flex flex-col items-center justify-center gap-3 rounded-[6px] border border-[1px] border-slate-200/60 bg-white p-4">
      <div>
        <h3 className="text-sm font-bold text-[#0F1432]">{title}</h3>
        {description ? <p className="text-xs text-[#6B6B6B]">{description}</p> : null}
        {action ? <div className="mt-3">{action}</div> : null}
      </div>
    </div>
  );
}
