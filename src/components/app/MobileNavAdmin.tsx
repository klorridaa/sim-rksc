"use client";

import Link from "next/link";
import { Menu } from "lucide-react";

import { cn } from "cn";
import { KASKELAS_NAV, type AdminNotifications } from "@/components/app/Admin/admin-nav";

export function MobileNavAdmin({
  activeHref,
  notifications,
  onMenuClick,
}: {
  activeHref?: string;
  notifications: AdminNotifications;
  onMenuClick: () => void;
}) {
  const inSystem = notifications.hasPendingVerif || notifications.hasPendingUsers;

  return (
    <nav
      aria-label="Navigasi KasKelas"
      className="sticky top-[52px] z-20 border-b border-border bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
    >
      <div className="flex gap-2 overflow-x-auto px-4 py-2.5 text-xs font-semibold">
        {KASKELAS_NAV.map((item) => {
          const active = activeHref === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-2 transition-colors",
                active ? "border-primary bg-primary text-white" : "border-border bg-white text-primary/80"
              )}
            >
              {item.short}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMenuClick}
          className="relative inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-white px-3.5 py-2 text-primary"
        >
          <Menu className="size-3.5" aria-hidden="true" />
          Sistem
          {inSystem ? <span className="size-2 rounded-full bg-destructive" aria-label="Ada item baru" /> : null}
        </button>
      </div>
    </nav>
  );
}
