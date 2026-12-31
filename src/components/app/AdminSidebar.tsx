"use client";

import Link from "next/link";
import * as React from "react";
import Image from "next/image";
import { cn } from "cn";

import { ADMIN_NAV, hasNotification, type AdminNotifications } from "@/components/app/Admin/admin-nav";

export function AdminSidebar({
  activeHref,
  notifications,
}: {
  activeHref?: string;
  notifications: AdminNotifications;
}) {
  return (
    <aside className="hidden w-[260px] shrink-0 border-r bg-[#0F1432] text-[#FFFFFF] md:block">
      <div className="flex h-full flex-col">
        <div className="px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="relative h-[40px] w-[40px]">
              <Image src="/assets/brand/CIPHER_Main-Logo_On-Navy.png" alt="CIPHER" fill className="object-contain" />
            </div>
          </div>
          <div className="mt-3 text-xs leading-snug text-white/70">Sistem Informasi Manajemen Kas Kelas</div>
        </div>

        <nav className="px-3 pb-6">
          {ADMIN_NAV.map((item) => {
            const active = activeHref === item.href;
            const Icon = item.icon;
            const dot = hasNotification(item.href, notifications);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "mb-1 relative flex items-center gap-3 rounded-[6px] px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#FFAA01] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F1432]",
                  active
                    ? "bg-[#FFAA01] text-[#0F1432]"
                    : "text-white/85 hover:bg-white/10 hover:text-white"
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="flex-1">{item.label}</span>
                {dot ? (
                  <span
                    className="inline-flex size-2 rounded-full bg-[#FF0020]"
                    aria-label="Ada item baru"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto px-5 pb-5 text-xs text-white/60">Mode Live</div>
      </div>
    </aside>
  );
}
