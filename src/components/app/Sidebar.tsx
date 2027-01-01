"use client";

import Link from "next/link";
import { LayoutDashboard, ReceiptText, Users } from "lucide-react";
import { cn } from "cn";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/riwayat", label: "Riwayat", icon: ReceiptText },
  { href: "/dashboard/anggota", label: "Anggota", icon: Users },
];

export function Sidebar({ activeHref }: { activeHref?: string }) {
  return (
    <aside className="hidden md:fixed md:left-0 md:top-0 md:z-20 md:h-screen md:w-[260px] md:shrink-0 md:border-r md:border-slate-200 md:bg-white md:block">
      <div className="flex h-full flex-col">
        <div className="border-b border-slate-100 px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">SIM Kas Kelas</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-slate-900">Kas Kelas</p>
          <p className="mt-1 text-sm text-slate-500">Monitor kas kelas secara transparan.</p>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {nav.map((item) => {
            const active = activeHref === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30",
                  active ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon className={cn("size-4 shrink-0", active ? "text-blue-600" : "text-slate-400")} aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Anggota aktif
          </div>
        </div>
      </div>
    </aside>
  );
}
