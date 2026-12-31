"use client";

import * as React from "react";

export function AuthPanel({
  children,
  title,
  subtitle,
}: {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="relative min-h-screen w-full bg-white overflow-x-hidden">
      <section className="flex min-h-screen items-center justify-center px-4 pb-24">
        <div className="w-full max-w-[420px] text-left">
          {children}
          <div className="mt-6 text-left text-xs font-semibold tracking-wide text-[#6B6B6B]">
            {subtitle}
          </div>
          <div className="mt-3 text-sm font-bold text-[#0F1432]">{title}</div>
        </div>
      </section>
    </div>
  );
}
