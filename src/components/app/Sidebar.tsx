"use client";

import Link from "next/link";
import Image from "next/image";
import * as React from "react";

import { cn } from "cn";

const nav = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/riwayat", label: "Riwayat" },
  { href: "/anggota", label: "Anggota" },
];

export function Sidebar({ activeHref }: { activeHref?: string }) {
  return (
    <aside className="hidden md:fixed md:left-0 md:top-0 md:z-20 md:h-screen md:w-[260px] md:shrink-0 md:border-r md:border-[#E8E8EC] md:bg-white md:block">
      <div className="flex h-full flex-col">
        <div className="px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="relative h-[40px] w-[40px]">
              <Image
                src="/assets/brand/CIPHER_Main-Logo_On-Navy.png"
                alt="CIPHER"
                fill
                className="object-contain"
              />
            </div>
          </div>
          <div className="mt-3 text-xs leading-snug text-[#6B6B6B]">Sistem Informasi Manajemen Kas Kelas</div>
        </div>

        <nav className="px-3 pb-6">
          {nav.map((item) => {
            const active = activeHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "mb-1 flex items-center rounded-[6px] px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#FFAA01]/20 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F1432]",
                  active
                    ? "bg-[#FAFAFA] text-[#0F1432]"
                    : "text-[#6B6B6B] hover:bg-[#FAFAFA] hover:text-[#0F1432]"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

      </div>
    </aside>
  );
}
