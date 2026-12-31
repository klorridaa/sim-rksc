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
    <div className="rounded-xl border bg-white p-6 text-center">
      <div className="mx-auto max-w-md">
        <h3 className="text-base font-semibold text-[#0F1432]">{title}</h3>
        {description ? <p className="mt-2 text-sm text-[#6B6B7F]">{description}</p> : null}
        {action ? <div className="mt-4">{action}</div> : null}
      </div>
    </div>
  );
}
