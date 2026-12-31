"use client";

import * as React from "react";
import { useRouter, usePathname } from "next/navigation";

import { apiGetMe } from "@/lib/api-client";

export function AuthGate({ children, role }: { children: React.ReactNode; role?: "member" | "admin" }) {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = React.useState(false);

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
        router.replace(res.data.role === "admin" ? "/admin" : "/dashboard");
        return;
      }
      setReady(true);
    }
    run();
    return () => {
      mounted = false;
    };
  }, [router, pathname, role]);

  if (!ready) return null;
  return <>{children}</>;
}
