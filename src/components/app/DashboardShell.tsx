"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { AdminSidebar } from "@/components/app/AdminSidebar";
import { MobileNavAdmin } from "@/components/app/MobileNavAdmin";
import { LogoutButton } from "@/components/app/LogoutButton";
import { apiGetDashboard, apiGetMe } from "@/lib/api-client";
import type { DashboardResponse, MeResponse } from "@/lib/api-client";
import { swrPeek } from "@/lib/ttl-cache";

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? undefined;
  const cached = swrPeek<MeResponse>("GET /api/auth/me");
  const [role, setRole] = React.useState<"member" | "admin">((cached?.role as "member" | "admin") ?? "member");
  const [pendingVerif, setPendingVerif] = React.useState(0);

  React.useEffect(() => {
    let mounted = true;
    apiGetMe().then((res) => {
      if (!mounted || !res.ok) return;
      setRole(res.data.role);
    });
    return () => { mounted = false; };
  }, []);

  React.useEffect(() => {
    if (role !== "admin") return;
    let mounted = true;
    const load = async () => {
      const res = await apiGetDashboard();
      if (!mounted || !res.ok) return;
      const data = res.data as DashboardResponse & { pendingBillsCount?: number };
      setPendingVerif(Number(data.pendingBillsCount ?? 0));
    };
    void load();
    const t = window.setInterval(() => { void load(); }, 30000);
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    window.addEventListener("cipher:pending-verif", onFocus);
    return () => { mounted = false; window.clearInterval(t); window.removeEventListener("focus", onFocus); window.removeEventListener("cipher:pending-verif", onFocus); };
  }, [role]);

  const isAdmin = role === "admin";

  return (
    <div className="min-h-screen w-full bg-muted">
      <div className="overflow-x-hidden">
        <AdminSidebar activeHref={pathname} role={role} pendingVerif={pendingVerif} />
        <div className="min-h-screen lg:ml-[260px]">
          <main className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
              <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                <Link href="/dashboard" aria-label="Kembali ke Dashboard" className="group flex min-w-0 items-center gap-3 rounded-none transition-opacity hover:opacity-90">
                  <div className="relative grid h-9 w-9 shrink-0 place-items-center rounded-none border border-slate-200/70 bg-slate-50/80 p-1 lg:hidden">
                    <div className="relative h-full w-full">
                      <Image src="/assets/brand/CIPHER_LogoIcon_On-Navy.png" alt="CIPHER" fill className="object-contain" sizes="36px" />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">SIM Kas Kelas</div>
                    <div className="mt-0.5">
                      <span className={isAdmin
                        ? "inline-flex items-center rounded-none border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-amber-700"
                        : "inline-flex items-center rounded-none border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-700"}>
                        {isAdmin ? "Admin" : "Anggota"}
                      </span>
                    </div>
                  </div>
                </Link>
                <div className="shrink-0">
                  <LogoutButton />
                </div>
              </div>
            </header>
            <div className="flex-1 px-4 py-5 pb-24 md:px-6 lg:pb-0">
              <div className="mx-auto w-full max-w-[1100px]">{children}</div>
            </div>
          </main>
        </div>
      </div>
      <MobileNavAdmin activeHref={pathname} role={role} pendingVerif={pendingVerif} />
    </div>
  );
}
