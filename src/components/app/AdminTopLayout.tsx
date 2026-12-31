"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";

import { AdminSidebar } from "@/components/app/AdminSidebar";
import { MobileNavAdmin } from "@/components/app/MobileNavAdmin";
import { LogoutButton } from "@/components/app/LogoutButton";

export default function AdminTopLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? undefined;

  return (
    <div className="min-h-screen bg-white">
      <div className="mx-auto flex min-h-screen max-w-[1400px]">
        <AdminSidebar activeHref={pathname} />
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b bg-white">
            <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
              <div className="flex items-center gap-3">
                <div className="relative h-[32px] w-[32px] md:hidden">
                  <Image
                    src="/assets/brand/CIPHER_Main-Logo_On-Navy.png"
                    alt="CIPHER"
                    fill
                    className="object-contain"
                  />
                </div>
                <div>
                  <div className="cipher-title text-sm">SIM Kas Kelas</div>
                  <div className="cipher-sub">Dashboard Admin</div>
                </div>
              </div>
              <LogoutButton />
            </div>
          </header>

          <div className="flex-1 px-4 py-5 md:px-6">
            <div className="mx-auto w-full max-w-[1100px]">{children}</div>
          </div>
        </main>
      </div>
      <MobileNavAdmin activeHref={pathname} />
    </div>
  );
}
