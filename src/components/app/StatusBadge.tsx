"use client";

import * as React from "react";

import type { BillStatus } from "@/lib/app-types";
import { cn } from "cn";

type Props = {
  status:
    | BillStatus
    | "pending" // registration
    | "aktif"; // member active
  className?: string;
};

export function StatusBadge({ status, className }: Props) {
  const cfg = React.useMemo(() => {
    switch (status) {
      case "belum_bayar":
        return {
          bg: "bg-slate-100",
          fg: "text-slate-700",
          bd: "border-slate-200",
          label: "Belum bayar",
        };
      case "menunggu_verifikasi":
        return {
          bg: "bg-[#FFAA01]",
          fg: "text-[#0F1432]",
          bd: "border-[#FFAA01]",
          label: "Menunggu verifikasi",
        };
      case "lunas":
        return {
          bg: "bg-emerald-100",
          fg: "text-emerald-800",
          bd: "border-emerald-200",
          label: "Lunas",
        };
      case "ditolak":
        return {
          bg: "bg-[#FF0020]",
          fg: "text-[#FFFFFF]",
          bd: "border-[#FF0020]",
          label: "Ditolak",
        };
      case "pending":
        return {
          bg: "bg-slate-100",
          fg: "text-slate-700",
          bd: "border-slate-200",
          label: "Menunggu persetujuan",
        };
      case "aktif":
        return {
          bg: "bg-emerald-100",
          fg: "text-emerald-800",
          bd: "border-emerald-200",
          label: "Aktif",
        };
      default:
        return {
          bg: "bg-[#EDEDED]",
          fg: "text-[#0F1432]",
          bd: "border-[#E0E0E0]",
          label: String(status),
        };
    }
  }, [status]);

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold",
        cfg.bg,
        cfg.fg,
        cfg.bd,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
