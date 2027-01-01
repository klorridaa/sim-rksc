"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { apiLogout } from "@/lib/api-client";

export function LogoutButton({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await apiLogout();
        router.replace("/login");
      }}
      className={[
        "inline-flex items-center gap-1.5 rounded-none border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <LogOut className="size-4" aria-hidden="true" />
      Keluar
    </button>
  );
}
