"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { cn } from "cn";
import { apiLogout } from "@/lib/api-client";

const nav = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/dashboard/riwayat", label: "Riwayat" },
  { href: "/dashboard/anggota", label: "Anggota" },
];

export function MobileNav({ activeHref }: { activeHref?: string }) {
  const router = useRouter();

  return (
    <nav
      aria-label="Navigasi utama"
      className="sticky top-[52px] z-20 border-b border-border bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
    >
      <div className="flex gap-2 overflow-x-auto px-4 py-2.5 text-xs font-semibold">
        {nav.map((item) => {
          const active = activeHref === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "shrink-0 rounded-none border px-3.5 py-2 transition-colors",
                active ? "border-primary bg-primary text-white" : "border-border bg-white text-primary/80"
              )}
            >
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={async () => { await apiLogout(); router.replace("/login"); }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-none border border-border bg-white px-3.5 py-2 text-destructive"
        >
          <LogOut className="size-3.5" aria-hidden="true" />
          Keluar
        </button>
      </div>
    </nav>
  );
}
