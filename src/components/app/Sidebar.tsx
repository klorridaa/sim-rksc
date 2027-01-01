"use client";

import Link from "next/link";
import Image from "next/image";

import { cn } from "cn";

const nav = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/riwayat", label: "Riwayat" },
  { href: "/dashboard/anggota", label: "Anggota" },
];

export function Sidebar({ activeHref }: { activeHref?: string }) {
  return (
    <aside className="hidden md:fixed md:left-0 md:top-0 md:z-20 md:h-screen md:w-[260px] md:shrink-0 md:border-r md:border-border md:bg-white md:block">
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
          <div className="mt-3 text-xs leading-snug text-muted-foreground">Sistem Informasi Manajemen Kas Kelas</div>
        </div>

        <nav className="px-3 pb-6">
          {nav.map((item) => {
            const active = activeHref === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "mb-1 flex items-center rounded-[6px] px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring/20 focus-visible:ring-offset-2 focus-visible:ring-offset-primary",
                  active
                    ? "bg-muted text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-primary"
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
