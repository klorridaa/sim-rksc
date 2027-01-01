"use client";

import * as React from "react";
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
    <div className="min-h-screen w-full overflow-x-hidden bg-slate-100">
      {isAdmin ? (
        <AdminSidebar activeHref={pathname} notifications={notifications} />
      ) : (
        <Sidebar activeHref={pathname} />
      )}
      <div className="min-h-screen md:ml-[260px]">
        <main className="flex min-w-0 flex-1 flex-col pb-24 md:pb-0">
          <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
            <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-8">
              <div className="flex items-center gap-3">
                {isAdmin ? (
                  <button
                    type="button"
                    aria-label="Buka menu admin"
                    onClick={() => setMenuOpen(true)}
                    className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 md:hidden"
                  >
                    <Menu className="size-5" aria-hidden="true" />
                  </button>
                ) : null}
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-400">KasKelas</p>
                  <div className="text-sm font-semibold text-slate-900">{isAdmin ? "Dashboard Admin" : "Dashboard Anggota"}</div>
                </div>
              </div>
              <LogoutButton />
            </div>
          </header>

          <div className="flex-1 p-4 md:p-8">
            <div className="mx-auto w-full max-w-[1200px]">{children}</div>
          </div>
        </main>
      </div>
      {isAdmin ? (
        <>
          <MobileNavAdmin activeHref={pathname} notifications={notifications} onMenuClick={() => setMenuOpen(true)} />
          <AdminMenuDrawer open={menuOpen} onClose={() => setMenuOpen(false)} activeHref={pathname} notifications={notifications} />
        </>
      ) : (
        <MobileNav activeHref={pathname} />
      )}
    </div>
  );
}
