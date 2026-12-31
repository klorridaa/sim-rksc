"use client";

import Link from "next/link";
import * as React from "react";
import Image from "next/image";
import { cn } from "cn";

import { apiAdminGetBills } from "@/lib/api-client";

const nav = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/verifikasi", label: "Verifikasi" },
  { href: "/admin/transaksi", label: "Transaksi" },
  { href: "/admin/anggota", label: "Kelola Anggota" },
  { href: "/admin/tagihan", label: "Kelola Tagihan" },
  { href: "/admin/qris", label: "Kelola QRIS" },
  { href: "/admin/whatsapp", label: "Kelola WhatsApp" },
];

export function AdminSidebar({ activeHref }: { activeHref?: string }) {
  const [hasPendingVerif, setHasPendingVerif] = React.useState(false);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      const res = await apiAdminGetBills();
      if (!mounted) return;
      if (!res.ok) return;
      setHasPendingVerif(res.data.some((b) => b.status === "menunggu_verifikasi"));
    }
    run();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <aside className="hidden w-[260px] shrink-0 border-r bg-[#0F1432] text-[#FFFFFF] md:block">
      <div className="flex h-full flex-col">
        <div className="px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="relative h-[40px] w-[40px]">
              <Image src="/assets/brand/CIPHER_Main-Logo_On-Navy.png" alt="CIPHER" fill className="object-contain" />
            </div>
          </div>
          <div className="mt-3 text-xs leading-snug text-white/80">Sistem Informasi Manajemen Kas Kelas</div>
        </div>

        <nav className="px-3 pb-6">
          {nav.map((item) => {
            const active = activeHref === item.href;
            const isVerif = item.href === "/admin/verifikasi";
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "mb-1 relative flex items-center rounded-full px-4 py-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-[#FFAA01] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F1432]",
                  active
                    ? "bg-[#FFAA01] text-[#0F1432]"
                    : "text-white/85 hover:bg-white/10 hover:text-white"
                )}
              >
                {isVerif && hasPendingVerif ? (
                  <span
                    className="mr-2 inline-flex h-2 w-2 rounded-full bg-[#FF0020]"
                    aria-label="Ada klaim menunggu verifikasi"
                  />
                ) : null}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto px-5 pb-5 text-xs text-white/70">Mode Live</div>
      </div>
    </aside>
  );
}
