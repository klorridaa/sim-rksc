"use client";

import Link from "next/link";
import { cn } from "cn";
import { KASKELAS_NAV, MEMBER_BOTTOM_NAV } from "@/components/app/Admin/admin-nav";

export function MobileNavAdmin({
  activeHref,
  role = "admin",
}: {
  activeHref?: string;
  role?: "member" | "admin";
}) {
  if (role === "member") {
    return (
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-white shadow-lg lg:hidden"
      >
        <div className="mx-auto grid h-[72px] max-w-lg grid-cols-5 items-end px-2 pb-[max(env(safe-area-inset-bottom),8px)]">
          {MEMBER_BOTTOM_NAV.map((item) => {
            const active = activeHref === item.href;
            const Icon = item.icon;
            if ("center" in item && item.center) {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className="flex flex-col items-center justify-end gap-1"
                >
                  <span className={cn(
                    "-mt-5 grid size-14 place-items-center rounded-full border-4 border-white bg-accent text-primary shadow-[0_8px_20px_rgba(15,20,50,0.22)] transition-transform active:scale-95",
                    active ? "ring-2 ring-primary/20" : ""
                  )}>
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <span className={cn("text-[10px] font-bold", active ? "text-primary" : "text-muted-foreground")}>{item.label}</span>
                </Link>
              );
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-w-0 flex-col items-center justify-end gap-1 px-1 py-2 text-[10px] font-semibold transition-colors",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className={cn("size-5", active ? "text-accent" : "text-muted-foreground")} aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  // Admin: top horizontal nav (mobile)
  const items = KASKELAS_NAV;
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
