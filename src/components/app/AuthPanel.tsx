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
    <div className="min-h-screen w-full bg-white">
      {/* Mobile header */}
      <div className="cipher-hero relative overflow-hidden bg-[#0F1432] py-3 px-4 md:hidden">
        <div className="cipher-binary absolute inset-0" />
        <div className="relative flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative h-[32px] w-[32px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/assets/brand/CIPHER_Main-Logo_On-Navy.png" alt="CIPHER" className="h-full w-full object-contain" />
            </div>
            <div>
              <div className="cipher-title text-sm text-white">{title}</div>
              <div className="cipher-sub text-white/70">Cyber Security Engineering — SIM Kas Kelas</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid min-h-screen grid-cols-1 md:grid-cols-2">
        <section className="relative hidden items-center justify-center bg-[#0F1432] p-10 md:flex">
          <div className="cipher-binary absolute inset-0" />
          <div className="relative w-full max-w-[420px] text-left">
            <div className="flex items-center gap-3">
              <div className="relative h-[64px] w-[64px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/brand/CIPHER_Main-Logo_On-Navy.png"
                  alt="CIPHER"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <div className="mt-6">
              <div className="cipher-title text-white">Cyber Security Engineering</div>
              <div className="mt-2 cipher-sub text-white/70">SIM Kas Kelas — {subtitle}</div>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center p-6 md:p-10">
          <div className="w-full max-w-[520px]">
            <div className="cipher-card p-6 md:p-8">
              {children}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
