import * as React from "react";

export function BrandFallbackLogo({ className }: { className?: string }) {
  return (
    <div
      className={
        className ??
        "flex h-[40px] w-[40px] items-center justify-center rounded-lg bg-[#0F1432]"
      }
    >
      <span className="cipher-h text-xs text-[#FFAA01]">CIPHER</span>
    </div>
  );
}
