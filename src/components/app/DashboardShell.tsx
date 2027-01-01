"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

import { AdminSidebar } from "@/components/app/AdminSidebar";
import { AdminMenuDrawer } from "@/components/app/Admin/AdminMenuDrawer";
import { MobileNavAdmin } from "@/components/app/MobileNavAdmin";
import { Sidebar } from "@/components/app/Sidebar";
import { MobileNav } from "@/components/app/MobileNav";
import { LogoutButton } from "@/components/app/LogoutButton";
import { apiAdminGetBills, apiAdminGetUsers, apiGetMe } from "@/lib/api-client";
import type { MeResponse } from "@/lib/api-client";
import { swrPeek } from "@/lib/ttl-cache";

export default function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? undefined;
  const cached = swrPeek<MeResponse>("GET /api/auth/me");
  const [role, setRole] = React.useState<"member" | "admin">((cached?.role as "member" | "admin") ?? "member");
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState({ hasPendingVerif: false, hasPendingUsers: false });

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
    async function run() {
      const [bills, users] = await Promise.all([apiAdminGetBills(), apiAdminGetUsers()]);
      if (!mounted) return;
      setNotifications({
        hasPendingVerif: bills.ok && bills.data.some((b) => b.status === "menunggu_verifikasi"),
        hasPendingUsers: users.ok && users.data.some((u) => u.statusAdmin === "pending"),
      });
    }
    void run();
    return () => { mounted = false; };
  }, [role]);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMenuOpen(false);
  }, [pathname]);

  const isAdmin = role === "admin";

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-muted">
      {isAdmin ? (
        <AdminSidebar activeHref={pathname} notifications={notifications} />
      ) : (
        <Sidebar activeHref={pathname} />
      )}
      <div className="min-h-screen md:ml-[260px]">
        <main className="flex min-w-0 flex-1 flex-col">
          {isAdmin ? (
            <MobileNavAdmin activeHref={pathname} notifications={notifications} onMenuClick={() => setMenuOpen(true)} />
          ) : (
            <MobileNav activeHref={pathname} />
          )}
          <header className="sticky top-0 z-30 border-b border-border bg-white">
            <div className="flex h-[52px] items-center justify-between gap-3 px-4 md:px-6">
              <div className="flex items-center gap-3">
                {isAdmin ? (
                  <button
                    type="button"
                    aria-label="Buka menu admin"
                    onClick={() => setMenuOpen(true)}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[6px] text-primary hover:bg-muted md:hidden"
                  >
                    <Menu className="size-5" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="relative h-[36px] w-[36px] md:hidden">
                    <Image src="/assets/brand/CIPHER_Main-Logo_On-Navy.png" alt="CIPHER" fill className="object-contain" />
                  </div>
                )}
                {isAdmin ? (
                  <div className="relative hidden h-[32px] w-[32px] md:block">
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

          <div className="flex-1 px-4 py-5 md:px-6">
            <div className="mx-auto w-full max-w-[1100px]">{children}</div>
          </div>
        </main>
      </div>
      {isAdmin ? (
        <AdminMenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} activeHref={pathname} notifications={notifications} />
      ) : null}
    </div>
  );
}
