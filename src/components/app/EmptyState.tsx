import * as React from "react";

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[12px] border border-dashed border-[#D7D7DE] bg-[#FAFAFA] px-6 py-10 text-center">
      {icon ? (
        <div className="flex size-12 items-center justify-center rounded-[12px] bg-[#0F1432]/5 text-[#6B6B6B]">
          {icon}
        </div>
      ) : null}
      <div className="space-y-1">
        <h3 className="text-sm font-bold text-[#0F1432]">{title}</h3>
        {description ? <p className="max-w-[320px] text-xs leading-relaxed text-[#6B6B6B]">{description}</p> : null}
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}
