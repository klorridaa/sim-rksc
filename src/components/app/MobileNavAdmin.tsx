"use client";

import Link from "next/link";
import * as React from "react";
import { cn } from "cn";

const nav = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/verifikasi", label: "Verif" },
  { href: "/admin/transaksi", label: "Tx" },
];

export function MobileNavAdmin({ activeHref }: { activeHref?: string }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 border-t bg-white md:hidden">
      <div className="grid grid-cols-3">
        {nav.map((item) => {
          const active = activeHref === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-center px-2 py-3 text-xs font-semibold",
                active ? "text-[#0F1432]" : "text-[#6B6B7F] hover:text-[#0F1432]"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
