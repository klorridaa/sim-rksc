"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { apiGetBillsMe } from "@/lib/api-client";
import { CurrencyText } from "@/components/app/CurrencyText";
import { StatusBadge } from "@/components/app/StatusBadge";
import { LoadingSkeleton } from "@/components/app/LoadingSkeleton";
import type { Bill } from "@/lib/app-types";

import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";

export default function RiwayatPage() {
  return (
    <AuthGate role="member">
      <RiwayatInner />
    </AuthGate>
  );
}

function RiwayatInner() {
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<"semua" | "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak">("semua");
  const [bills, setBills] = React.useState<Bill[]>([]);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      try {
        setLoading(true);
        const res = await apiGetBillsMe();
        if (!mounted) return;
        if (res.ok) setBills(res.data);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = React.useMemo(() => {
    if (filter === "semua") return bills;
    return bills.filter((b) => b.status === filter);
  }, [bills, filter]);

  if (loading) return <LoadingSkeleton lines={8} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {[
          "semua",
          "belum_bayar",
          "menunggu_verifikasi",
          "lunas",
          "ditolak",
        ].map((k) => {
          const active = filter === k;
          return (
            <Button
              key={k}
              variant={active ? "default" : "outline"}
              className={active ? "bg-[#FFAA01] text-[#0F1432]" : "border-[#0F1432]/20"}
              onClick={() => setFilter(k as typeof filter)}
            >
              {k.replaceAll("_", " ")}
            </Button>
          );
        })}
      </div>

      <div className="rounded-2xl border bg-white p-4">
        <div className="overflow-x-auto">
          <Table>
            <thead>
              <tr className="text-left cipher-th">
                <th className="min-w-[140px]">Periode</th>
                <th className="min-w-[120px]">Nominal</th>
                <th className="min-w-[190px]">Status</th>
                <th className="min-w-[220px]">Kode</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-t">
                  <td className="py-3 text-sm font-semibold text-[#0F1432]">{b.periode?.label}</td>
                  <td className="py-3 text-sm font-semibold text-[#0F1432]">
                    <CurrencyText value={b.nominal} />
                  </td>
                  <td className="py-3">
                    <StatusBadge status={b.status} />
                  </td>
                  <td className="py-3 text-sm font-semibold text-[#6B6B7F]">
                    <span className="cipher-num">{b.kodeKonfirmasi ?? "-"}</span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-5 text-center text-sm font-semibold text-[#6B6B7F]">
                    Tidak ada data
                  </td>
                </tr>
              ) : null}
            </tbody>
          </Table>
        </div>
      </div>
    </div>
  );
}
