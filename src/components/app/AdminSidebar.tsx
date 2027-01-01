"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import { cn } from "cn";

import { ADMIN_NAV, KASKELAS_NAV, hasNotification, type AdminNotifications } from "@/components/app/Admin/admin-nav";

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  dot,
}: {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  active: boolean;
  dot?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-3 rounded-[6px] px-3.5 py-2.5 text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent",
        active ? "bg-primary text-white" : "text-primary/75 hover:bg-muted hover:text-primary"
      )}
    >
      {active ? <span className="absolute left-0 top-1 bottom-1 w-[3px] rounded-full bg-accent" aria-hidden="true" /> : null}
      <Icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-muted-foreground")} aria-hidden="true" />
      <span className="flex-1 truncate">{label}</span>
      {dot ? <span className="inline-flex size-2 rounded-full bg-destructive" aria-label="Ada item baru" /> : null}
    </Link>
  );
}

export function AdminSidebar({
  activeHref,
  notifications,
  role = "admin",
}: {
  activeHref?: string;
  notifications: AdminNotifications;
  role?: "member" | "admin";
}) {
  const mainNav = role === "admin" ? KASKELAS_NAV : KASKELAS_NAV.filter((i) => i.href !== "/dashboard/admin/pengaturan");

  return (
    <aside className="hidden md:fixed md:left-0 md:top-0 md:z-20 md:block md:h-screen md:w-[260px] md:border-r md:border-border md:bg-white">
      <div className="flex h-full flex-col">
        <div className="border-b border-border px-5 py-5">
          <p className="cipher-num text-[11px] font-bold uppercase tracking-[0.28em] text-muted-foreground">KasKelas</p>
          <p className="cipher-title mt-2 text-xl font-bold tracking-[-0.03em] text-primary">Pencatat Uang Kas</p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Monitor kas harian kelas secara realtime.</p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3">
          <div>
            <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Menu Utama</div>
            <div className="space-y-1">
              {mainNav.map((item) => (
                <NavLink key={item.href} href={item.href} label={item.label} icon={item.icon} active={activeHref === item.href} />
              ))}
            </div>
          </div>
          {role === "admin" ? (
            <div>
              <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Sistem Kas Kelas</div>
              <div className="space-y-1">
                {ADMIN_NAV.map((item) => (
                  <NavLink
                    key={item.href}
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    active={activeHref === item.href}
                    dot={hasNotification(item.href, notifications)}
                  />
                ))}
              </div>
            </div>
          ) : null}
        </nav>

        <div className="border-t border-border px-5 py-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span className="inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            {role === "admin" ? "Panel admin aktif" : "Mode lihat saja"}
          </div>
        </div>
      </div>
    </aside>
  );
}
