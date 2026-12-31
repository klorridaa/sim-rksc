"use client";

import * as React from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";

import { AdminSidebar } from "@/components/app/AdminSidebar";
import { AdminMenuDrawer } from "@/components/app/Admin/AdminMenuDrawer";
import { MobileNavAdmin } from "@/components/app/MobileNavAdmin";
import { LogoutButton } from "@/components/app/LogoutButton";
import { apiAdminGetBills, apiAdminGetUsers } from "@/lib/api-client";

export default function AdminTopLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? undefined;
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState({ hasPendingVerif: false, hasPendingUsers: false });

  React.useEffect(() => {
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
    return () => {
      mounted = false;
    };
  }, []);

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMenuOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-[#FAFAFA]">
      <AdminSidebar activeHref={pathname} notifications={notifications} />
      <div className="min-h-screen md:ml-[260px]">
        <main className="flex min-w-0 flex-1 flex-col pb-24 md:pb-0">
          <header className="sticky top-0 z-20 border-b border-[#E8E8EC] bg-white">
            <div className="flex items-center justify-between gap-3 px-4 py-3 md:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Buka menu admin"
                  onClick={() => setMenuOpen(true)}
                  className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[6px] text-[#0F1432] hover:bg-[#FAFAFA] md:hidden"
                >
                  <Menu className="size-5" aria-hidden="true" />
                </button>
                <div className="relative hidden h-[32px] w-[32px] md:block">
                  <Image
                    src="/assets/brand/CIPHER_LogoIcon_On-Navy.png"
                    alt="CIPHER"
                    fill
                    className="object-contain"
                    sizes="32px"
                  />
                </div>
                <div className="min-w-0">
                  <div className="cipher-title text-sm font-bold tracking-[-0.03em] text-[#0F1432]">SIM Kas Kelas</div>
                  <div className="cipher-sub text-sm text-[#6B6B6B]">Dashboard Admin</div>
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
      <MobileNavAdmin
        activeHref={pathname}
        notifications={notifications}
        onMenuClick={() => setMenuOpen(true)}
      />
      <AdminMenuDrawer
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        activeHref={pathname}
        notifications={notifications}
      />
    </div>
  );
}
