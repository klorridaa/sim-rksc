"use client";

import Link from "next/link";
import Image from "next/image";
import { cn } from "cn";

import { ADMIN_NAV, hasNotification, type AdminNotifications } from "@/components/app/Admin/admin-nav";

const GROUPS: Array<{ label: string; hrefs: string[] }> = [
  { label: "Ringkasan", hrefs: ["/dashboard/admin"] },
  { label: "Operasional", hrefs: ["/dashboard/admin/verifikasi", "/dashboard/admin/transaksi", "/dashboard/admin/tagihan"] },
  { label: "Pengaturan", hrefs: ["/dashboard/admin/anggota", "/dashboard/admin/qris", "/dashboard/admin/whatsapp"] },
];

export function AdminSidebar({
  activeHref,
  notifications,
}: {
  activeHref?: string;
  notifications: AdminNotifications;
}) {
  return (
    <aside className="hidden md:fixed md:left-0 md:top-0 md:z-20 md:h-screen md:w-[260px] md:shrink-0 md:border-r md:border-primary-foreground/10 md:bg-primary md:block">
      <div className="flex h-full flex-col">
        <div className="border-b border-white/10 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="relative h-10 w-10 shrink-0">
              <Image src="/assets/brand/CIPHER_LogoIcon_On-Navy.png" alt="CIPHER" fill className="object-contain" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-[-0.02em] text-white" style={{ fontFamily: "var(--font-display)" }}>CIPHER</div>
              <div className="text-[11px] text-white/55">Admin Panel</div>
            </div>
          </div>
          <div className="mt-4 text-[11px] leading-relaxed text-white/45">Sistem Informasi Manajemen Kas Kelas</div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4">
          {GROUPS.map((group, gi) => (
            <div key={group.label} className={gi > 0 ? "mt-5" : ""}>
              <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">{group.label}</div>
              <div className="space-y-1">
                {ADMIN_NAV.filter((item) => group.hrefs.includes(item.href)).map((item) => {
                  const active = activeHref === item.href;
                  const Icon = item.icon;
                  const dot = hasNotification(item.href, notifications);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-primary",
                        active
                          ? "bg-white/10 text-white shadow-[inset_3px_0_0_var(--accent)]"
                          : "text-white/68 hover:bg-white/6 hover:text-white"
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-white/55 group-hover:text-white/80")} aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {dot ? (
                        <span className="inline-flex size-2 rounded-full bg-destructive ring-2 ring-primary" aria-label="Ada item baru" />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-4">
          <div className="flex items-center gap-2 text-[11px] text-white/35">
            <span className="inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Panel admin aktif
          </div>
        </div>
      </div>
    </aside>
  );
}
