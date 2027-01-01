"use client";

import * as React from "react";
import Link from "next/link";
import { Menu, ReceiptText, ShieldCheck, Wallet, X } from "lucide-react";
import { cn } from "cn";
import { KASKELAS_NAV, MEMBER_BOTTOM_NAV } from "@/components/app/Admin/admin-nav";

const ADMIN_BOTTOM_NAV = [
  { href: "/dashboard", label: "Beranda", icon: KASKELAS_NAV[0].icon },
  { href: "/dashboard/admin/verifikasi", label: "Verifikasi", icon: ShieldCheck },
  { href: "/dashboard/admin/kas", label: "Catat", icon: Wallet, center: true as const },
  { href: "/dashboard/admin/rekap", label: "Rekap", icon: ReceiptText },
  { href: "#menu", label: "Menu", icon: Menu, menu: true as const },
] as const;

const ADMIN_DRAWER_HREFS = new Set([
  "/dashboard/admin/siswa",
  "/dashboard/admin/dompet",
  "/dashboard/admin/penarikan",
  "/dashboard/admin/pengaturan",
]);

export function MobileNavAdmin({
  activeHref,
  role = "admin",
  pendingVerif = 0,
}: {
  activeHref?: string;
  role?: "member" | "admin";
  pendingVerif?: number;
}) {
  const [open, setOpen] = React.useState(false);

  if (role === "member") {
    return (
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-0 right-0 z-50 overflow-visible border-t border-border bg-white shadow-lg lg:hidden"
      >
        <div className="mx-auto grid h-[72px] max-w-lg grid-cols-5 items-end overflow-visible px-2 pb-[max(env(safe-area-inset-bottom),8px)]">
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
                    "-mt-5 grid size-14 place-items-center rounded-none border-4 border-white bg-accent text-primary shadow-[0_8px_18px_rgba(255,170,1,0.35)] transition-transform active:scale-95",
                    active ? "ring-2 ring-primary/20" : ""
                  )}>
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <span className={cn("text-[10px] font-bold", active ? "text-primary" : "text-muted-foreground")}>{item.label}</span>
                </Link>
              );
            }
            const showDot = false;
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
                <span className="relative inline-flex">
                  <Icon className={cn("size-5", active ? "text-accent" : "text-muted-foreground")} aria-hidden="true" />
                  {showDot ? <span className="absolute -right-1 -top-1 inline-flex size-2 rounded-full bg-destructive" aria-label="Ada verifikasi menunggu" /> : null}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    );
  }

  // Admin mobile: bottom bar + drawer (desktop pakai sidebar)
  const drawerActive = !!activeHref && ADMIN_DRAWER_HREFS.has(activeHref);
  return (
    <>
      <nav
        aria-label="Navigasi utama"
        className="fixed bottom-0 left-0 right-0 z-50 overflow-visible border-t border-border bg-white shadow-lg lg:hidden"
      >
        <div className="mx-auto grid h-[72px] max-w-lg grid-cols-5 items-end overflow-visible px-2 pb-[max(env(safe-area-inset-bottom),8px)]">
          {ADMIN_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = "menu" in item ? (open || drawerActive) : activeHref === item.href;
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
                    "-mt-5 grid size-14 place-items-center rounded-none border-4 border-white bg-accent text-primary shadow-[0_8px_18px_rgba(255,170,1,0.35)] transition-transform active:scale-95",
                    active ? "ring-2 ring-primary/20" : ""
                  )}>
                    <Icon className="size-6" aria-hidden="true" />
                  </span>
                  <span className={cn("text-[10px] font-bold", active ? "text-primary" : "text-muted-foreground")}>{item.label}</span>
                </Link>
              );
            }
            if ("menu" in item && item.menu) {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => setOpen(true)}
                  aria-label="Buka menu"
                  aria-expanded={open}
                  className={cn(
                    "flex min-w-0 flex-col items-center justify-end gap-1 px-1 py-2 text-[10px] font-semibold transition-colors",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  <Icon className={cn("size-5", active ? "text-accent" : "text-muted-foreground")} aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            }
            const showDot = item.href === "/dashboard/admin/verifikasi" && pendingVerif > 0;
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
                <span className="relative inline-flex">
                  <Icon className={cn("size-5", active ? "text-accent" : "text-muted-foreground")} aria-hidden="true" />
                  {showDot ? <span className="absolute -right-1.5 -top-1 inline-flex size-2 rounded-full bg-destructive" aria-label="Ada verifikasi menunggu" /> : null}
                </span>
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {open ? (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu admin">
          <button type="button" className="absolute inset-0 bg-primary/40" aria-label="Tutup menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-[min(300px,85vw)] flex-col border-l border-border bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-border px-4 py-4">
              <div>
                <p className="cipher-num text-[10px] font-bold uppercase tracking-[0.24em] text-muted-foreground">KasKelas</p>
                <p className="cipher-title mt-1 text-base font-bold text-primary">Menu Admin</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Tutup menu" className="inline-flex size-9 items-center justify-center rounded-none border border-border text-primary">
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3">
              <div className="space-y-1">
                {KASKELAS_NAV.map((item) => {
                  const active = activeHref === item.href;
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "relative flex items-center gap-3 rounded-none px-3.5 py-2.5 text-sm font-semibold transition-colors",
                        active ? "bg-primary text-white" : "text-primary/75 hover:bg-muted hover:text-primary"
                      )}
                    >
                      {active ? <span className="absolute left-0 top-1 bottom-1 w-[3px] rounded-none bg-accent" aria-hidden="true" /> : null}
                      <Icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-muted-foreground")} aria-hidden="true" />
                      <span className="flex-1 truncate">{item.label}</span>
                      {role === "admin" && item.href === "/dashboard/admin/verifikasi" && pendingVerif > 0 ? <span className="inline-flex size-2 rounded-full bg-destructive" aria-label="Ada verifikasi menunggu" /> : null}
                    </Link>
                  );
                })}
              </div>
            </nav>
          </div>
        </div>
      ) : null}
    </>
  );
}
