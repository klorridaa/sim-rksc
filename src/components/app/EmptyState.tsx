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
    <div className="flex flex-col items-center justify-center gap-2 rounded-[12px] border border-dashed border-[#E8E8EC] bg-white p-6 text-center">
      <h3 className="text-sm font-bold text-[#0F1432]">{title}</h3>
      {description ? <p className="text-xs text-[#6B6B6B]">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
