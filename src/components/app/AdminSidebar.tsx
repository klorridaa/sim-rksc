"use client";

import Link from "next/link";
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
    <aside className="hidden md:fixed md:left-0 md:top-0 md:z-20 md:h-screen md:w-[260px] md:shrink-0 md:border-r md:border-slate-200 md:bg-white md:block">
      <div className="flex h-full flex-col">
        <div className="border-b border-slate-100 px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-slate-400">SIM Kas Kelas</p>
          <p className="mt-2 text-xl font-semibold tracking-tight text-slate-900">Admin Panel</p>
          <p className="mt-1 text-sm text-slate-500">Kelola kas, tagihan, dan anggota.</p>
        </div>

        <nav className="flex-1 overflow-y-auto p-4">
          {GROUPS.map((group, gi) => (
            <div key={group.label} className={gi > 0 ? "mt-5" : ""}>
              <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{group.label}</div>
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
                        "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30",
                        active ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", active ? "text-blue-600" : "text-slate-400 group-hover:text-slate-600")} aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {dot ? <span className="inline-flex size-2 rounded-full bg-rose-500" aria-label="Ada item baru" /> : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="inline-block size-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            Panel admin aktif
          </div>
        </div>
      </div>
    </aside>
  );
}
