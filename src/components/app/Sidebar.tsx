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
    <aside className="hidden md:fixed md:left-0 md:top-0 md:z-20 md:block md:h-screen md:w-[260px] md:border-r md:border-border md:bg-white">
      <div className="flex h-full flex-col">
        <div className="border-b border-border px-5 py-5">
          <p className="cipher-num text-[11px] font-bold uppercase tracking-[0.28em] text-muted-foreground">KasKelas</p>
          <p className="cipher-title mt-2 text-xl font-bold tracking-[-0.03em] text-primary">Pencatat Uang Kas</p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Monitor kas kelas secara transparan.</p>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {nav.map((item) => {
            const active = activeHref === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-[6px] px-3.5 py-2.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  active ? "bg-primary text-white" : "text-primary/75 hover:bg-muted hover:text-primary"
                )}
              >
                {active ? <span className="absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-accent" aria-hidden="true" /> : null}
                <Icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-muted-foreground")} aria-hidden="true" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border px-5 py-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Anggota aktif
          </div>
        </div>
      </div>
    </aside>
  );
}
