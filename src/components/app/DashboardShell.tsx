"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { cn } from "cn";

import { AdminSidebar } from "@/components/app/AdminSidebar";
import { MobileNavAdmin } from "@/components/app/MobileNavAdmin";
import { LogoutButton } from "@/components/app/LogoutButton";
import { apiGetMe } from "@/lib/api-client";
import type { MeResponse } from "@/lib/api-client";
import { swrPeek } from "@/lib/ttl-cache";

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? undefined;
  const cached = swrPeek<MeResponse>("GET /api/auth/me");
  const [role, setRole] = React.useState<"member" | "admin">((cached?.role as "member" | "admin") ?? "member");

  React.useEffect(() => {
    let mounted = true;
    apiGetMe().then((res) => {
      if (!mounted || !res.ok) return;
      setRole(res.data.role);
    });
    return () => { mounted = false; };
  }, []);

  const isAdmin = role === "admin";

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-muted">
      <AdminSidebar activeHref={pathname} role={role} />
      <div className="min-h-screen lg:ml-[260px]">
        <main className="flex min-w-0 flex-1 flex-col">
          <MobileNavAdmin activeHref={pathname} role={role} />
          <header className="sticky top-0 z-30 border-b border-border bg-white">
            <div className="flex h-[52px] items-center justify-between gap-3 px-4 md:px-6">
              <div className="flex items-center gap-3">
                <div className="relative h-[36px] w-[36px] lg:hidden">
                  <Image src="/assets/brand/CIPHER_Main-Logo_On-Navy.png" alt="CIPHER" fill className="object-contain" />
                </div>
                {isAdmin ? (
                  <div className="relative hidden h-[32px] w-[32px] lg:block">
                    <Image src="/assets/brand/CIPHER_LogoIcon_On-Navy.png" alt="CIPHER" fill className="object-contain" sizes="32px" />
                  </div>
                ) : null}
                <div className="min-w-0">
                  <div className="cipher-title text-sm font-bold tracking-[-0.03em] text-primary">SIM Kas Kelas</div>
                  <div className="cipher-sub text-sm text-muted-foreground">{isAdmin ? "Dashboard Admin" : "Dashboard Anggota"}</div>
                </div>
              </div>
              <LogoutButton />
            </div>
          </header>

          <div className={cn("flex-1 px-4 py-5 md:px-6", !isAdmin ? "pb-24 lg:pb-5" : "")}>
            <div className="mx-auto w-full max-w-[1100px]">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
