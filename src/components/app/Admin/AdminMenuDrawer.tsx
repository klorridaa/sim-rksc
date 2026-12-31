"use client";

import Link from "next/link";
import * as React from "react";
import { X } from "lucide-react";

import { cn } from "cn";
import { LogoutButton } from "@/components/app/LogoutButton";
import { ADMIN_NAV, hasNotification, type AdminNotifications } from "@/components/app/Admin/admin-nav";

const GROUPS: Array<{ label: string; hrefs: string[] }> = [
  { label: "Ringkasan", hrefs: ["/dashboard/admin"] },
  { label: "Operasional", hrefs: ["/dashboard/admin/verifikasi", "/dashboard/admin/transaksi", "/dashboard/admin/tagihan"] },
  { label: "Pengaturan", hrefs: ["/dashboard/admin/anggota", "/dashboard/admin/qris", "/dashboard/admin/whatsapp"] },
];

export function AdminMenuDrawer({
  open,
  onClose,
  activeHref,
  notifications,
}: {
  open: boolean;
  onClose: () => void;
  activeHref?: string;
  notifications: AdminNotifications;
}) {
  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu admin">
      <button
        type="button"
        aria-label="Tutup menu"
        onClick={onClose}
        className="absolute inset-0 bg-[#0F1432]/60"
      />
      <div className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-[16px] border-t border-[#E8E8EC] bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="sticky top-0 flex items-center justify-between border-b border-[#E8E8EC] bg-white px-4 py-3">
          <div>
            <div className="text-sm font-bold tracking-[-0.03em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Menu Admin</div>
            <div className="text-xs text-[#6B6B6B]">SIM Kas Kelas</div>
          </div>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={onClose}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[6px] text-[#0F1432] hover:bg-[#FAFAFA]"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="grid gap-4 p-3">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B6B6B]">{group.label}</div>
              <div className="grid gap-1">
                {ADMIN_NAV.filter((item) => group.hrefs.includes(item.href)).map((item) => {
                  const active = activeHref === item.href;
                  const Icon = item.icon;
                  const dot = hasNotification(item.href, notifications);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-[46px] items-center gap-3 rounded-[8px] px-4 text-sm font-semibold",
                        active
                          ? "bg-[#FFAA01]/10 text-[#0F1432] shadow-[inset_3px_0_0_#FFAA01]"
                          : "text-[#6B6B6B] hover:bg-[#FAFAFA] hover:text-[#0F1432]"
                      )}
                    >
                      <Icon className={cn("size-5 shrink-0", active ? "text-[#B86A00]" : "")} aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {dot ? (
                        <span className="inline-flex size-2.5 rounded-full bg-[#FF0020]" aria-label="Ada item baru" />
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="border-t pt-2">
            <LogoutButton className="min-h-[46px] w-full text-sm text-[#FF0020]" />
          </div>
        </nav>
      </div>
    </div>
  );
}
