"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import * as React from "react";
import { LayoutDashboard, LogOut, ReceiptText, Users } from "lucide-react";

import { cn } from "cn";
import { apiLogout } from "@/lib/api-client";

const nav = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/riwayat", label: "Riwayat", icon: ReceiptText },
  { href: "/anggota", label: "Anggota", icon: Users },
];

export function MobileNav({ activeHref }: { activeHref?: string }) {
  const router = useRouter();

  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E8E8EC] bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-4">
        {nav.map((item) => {
          const active = activeHref === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold",
                active ? "text-[#0F1432]" : "text-[#6B6B6B]"
              )}
            >
              <span
                className={cn(
                  "flex h-7 items-center rounded-full px-3",
                  active ? "bg-[#FFAA01]/15 text-[#0F1432]" : "text-[#6B6B6B]"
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
          onClick={async () => {
            await apiLogout();
            router.replace("/login");
          }}
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold text-[#6B6B6B]"
        >
          <span className="flex h-7 items-center rounded-full px-3">
            <LogOut className="size-4" aria-hidden="true" />
          </span>
          Keluar
        </button>
      </div>
    </nav>
  );
}
