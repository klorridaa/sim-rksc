"use client";

import Link from "next/link";
import { ArrowLeftRight, LayoutDashboard, Menu, ShieldCheck, Users } from "lucide-react";

import { cn } from "cn";
import type { AdminNotifications } from "@/components/app/Admin/admin-nav";

const nav = [
  { href: "/dashboard/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/admin/verifikasi", label: "Verif", icon: ShieldCheck },
  { href: "/dashboard/admin/transaksi", label: "Tx", icon: ArrowLeftRight },
  { href: "/dashboard/admin/anggota", label: "Anggota", icon: Users },
] as const;

export function MobileNavAdmin({
  activeHref,
  notifications,
  onMenuClick,
}: {
  activeHref?: string;
  notifications: AdminNotifications;
  onMenuClick: () => void;
}) {
  return (
    <nav
      aria-label="Navigasi admin"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-5">
        {nav.map((item) => {
          const active = activeHref === item.href;
          const Icon = item.icon;
          const dot =
            item.href === "/dashboard/admin/verifikasi"
              ? notifications.hasPendingVerif
              : item.href === "/dashboard/admin/anggota"
                ? notifications.hasPendingUsers
                : false;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold",
                active ? "text-primary" : "text-muted-foreground"
              )}
            >
              {dot ? (
                <span
                  className="absolute right-2 top-2 size-2 rounded-full bg-destructive"
                  aria-label="Ada item baru"
                />
              ) : null}
              <span
                className={cn(
                  "flex h-7 items-center rounded-full px-3",
                  active ? "bg-accent/15 text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
              </span>
              {item.label}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Buka menu lengkap"
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold text-muted-foreground"
        >
          <span className="flex h-7 items-center rounded-full px-3">
            <Menu className="size-4" aria-hidden="true" />
          </span>
          Menu
        </button>
      </div>
    </nav>
  );
}
