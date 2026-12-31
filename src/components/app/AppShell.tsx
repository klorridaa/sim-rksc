"use client";

import * as React from "react";
import { usePathname } from "next/navigation";

import { Sidebar } from "@/components/app/Sidebar";
import { MobileNav } from "@/components/app/MobileNav";
import { LogoutButton } from "@/components/app/LogoutButton";
import Image from "next/image";

export function AppShell({
  children,
  variant,
}: {
  children: React.ReactNode;
  variant: "member" | "admin";
}) {
  const pathname = usePathname();
  const activeHref = pathname ?? undefined;

  const logo = (
    <div className="relative h-[36px] w-[36px]">
      <Image src="/assets/brand/CIPHER_Main-Logo_On-Navy.png" alt="CIPHER" fill className="object-contain" />
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAFAFA]">
      <div className="mx-auto flex min-h-screen max-w-[1400px]">
        <Sidebar activeHref={activeHref} />
        <main className="flex min-w-0 flex-1 flex-col pb-24 md:pb-0">
          <header className="sticky top-0 z-20 border-b border-[#E8E8EC] bg-white">
            <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
              <div className="flex items-center gap-3">
                <div className="md:hidden">{logo}</div>
                <div className="min-w-0">
                  <div className="cipher-title text-sm">SIM Kas Kelas</div>
                  <div className="cipher-sub">{variant === "admin" ? "Dashboard Admin" : "Dashboard Anggota"}</div>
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
      <MobileNav activeHref={activeHref} />
    </div>
  );
}
