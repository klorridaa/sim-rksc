"use client";

import Link from "next/link";
import * as React from "react";
import { X } from "lucide-react";

import { cn } from "cn";
import { LogoutButton } from "@/components/app/LogoutButton";
import { ADMIN_NAV, hasNotification, type AdminNotifications } from "@/components/app/Admin/admin-nav";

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
      <div className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)] shadow-xl">
        <div className="sticky top-0 flex items-center justify-between border-b bg-white px-4 py-3">
          <div>
            <div className="cipher-title text-sm">Menu Admin</div>
            <div className="cipher-sub">SIM Kas Kelas</div>
          </div>
          <button
            type="button"
            aria-label="Tutup menu"
            onClick={onClose}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[#0F1432]/5 text-[#0F1432]"
          >
            <X className="size-5" />
          </button>
        </div>

        <nav className="grid gap-1 p-3">
          {ADMIN_NAV.map((item) => {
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
                  "flex min-h-[46px] items-center gap-3 rounded-xl px-4 text-sm font-semibold",
                  active ? "bg-[#FFAA01] text-[#0F1432]" : "text-[#0F1432] hover:bg-[#F6F6FB]"
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {dot ? (
                  <span
                    className="inline-flex size-2.5 rounded-full bg-[#FF0020]"
                    aria-label="Ada item baru"
                  />
                ) : null}
              </Link>
            );
          })}

          <div className="mt-2 border-t pt-1">
            <LogoutButton className="min-h-[46px] w-full text-sm text-[#FF0020]" />
          </div>
        </nav>
      </div>
    </div>
  );
}
