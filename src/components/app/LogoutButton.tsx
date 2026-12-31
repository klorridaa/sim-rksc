"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { apiLogout } from "@/lib/api-client";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await apiLogout();
        router.replace("/login");
      }}
      className="text-xs font-semibold text-[#6B6B7F] underline underline-offset-4 hover:text-[#0F1432]"
    >
      Keluar
    </button>
  );
}
