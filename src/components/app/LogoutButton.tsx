"use client";

import * as React from "react";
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
        "inline-flex min-h-[40px] items-center gap-1.5 px-2 text-xs font-semibold text-[#6B6B7F] hover:text-[#0F1432]",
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
