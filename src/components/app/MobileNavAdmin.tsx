"use client";

import Link from "next/link";

import { cn } from "cn";
import { KASKELAS_NAV, MEMBER_NAV } from "@/components/app/Admin/admin-nav";

export function MobileNavAdmin({
  activeHref,
  role = "admin",
}: {
  activeHref?: string;
  role?: "member" | "admin";
}) {
  const items = role === "admin" ? KASKELAS_NAV : MEMBER_NAV;

  return (
    <nav
      aria-label="Navigasi KasKelas"
      className="sticky top-[52px] z-20 border-b border-border bg-white [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
    >
      <div className="flex gap-2 overflow-x-auto px-4 py-2.5 text-xs font-semibold">
        {items.map((item) => {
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
      </div>
    </nav>
  );
}
