"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";

import { apiGetMe } from "@/lib/api-client";
import type { MeResponse } from "@/lib/api-client";
import { swrPeek } from "@/lib/swr-cache";

export function AuthGate({ children, role }: { children: React.ReactNode; role?: "member" | "admin" }) {
  const router = useRouter();
  const pathname = usePathname();
  // Render instan bila cache /api/auth/me sudah ada (navigasi antar halaman).
  const [ready, setReady] = React.useState<boolean>(() => {
    const cached = swrPeek<MeResponse>("GET /api/auth/me");
    return !!cached && (!role || cached.role === role);
  });

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      const res = await apiGetMe();
      if (!mounted) return;
      if (!res.ok) {
        router.replace(`/login?next=${encodeURIComponent(pathname ?? "/dashboard")}`);
        return;
      }
      if (role && res.data.role !== role) {
        router.replace(res.data.role === "admin" ? "/dashboard/admin" : "/dashboard");
        return;
      }
      setReady(true);
    }
    run();
    return () => {
      mounted = false;
    };
  }, [router, pathname, role]);

  if (!ready) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Memuat halaman">
        <div className="h-8 w-48 animate-pulse rounded bg-[#E8E8EC]" />
        <div className="h-4 w-72 max-w-full animate-pulse rounded bg-[#ECECF0]" />
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-28 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
          <div className="h-28 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
          <div className="h-28 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
        </div>
        <div className="h-40 animate-pulse rounded-[12px] border border-[#E8E8EC] bg-white" />
      </div>
    );
  }
  return <>{children}</>;
}
