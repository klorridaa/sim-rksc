"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { AuthGate } from "@/components/app/AuthGate";
import { MemberPaymentPanel } from "@/components/app/MemberPaymentPanel";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatRupiah } from "@/lib/format";
import { apiGetBillsMe, apiGetMe, apiGetSummary } from "@/lib/api-client";
import type { Bill } from "@/lib/app-types";

import { LoadingSkeleton } from "@/components/app/LoadingSkeleton";
import { Button } from "@/components/ui/button";

export default function DashboardPage() {
  return (
    <AuthGate role="member">
      <DashboardInner />
    </AuthGate>
  );
}

function DashboardInner() {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [saldo, setSaldo] = React.useState(0);
  const [activeBill, setActiveBill] = React.useState<Bill | null>(null);
  const [bills, setBills] = React.useState<Bill[]>([]);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      try {
        setLoading(true);
        const [me, billsRes, summaryRes] = await Promise.all([
          apiGetMe(),
          apiGetBillsMe(),
          apiGetSummary(),
        ]);
        if (!mounted) return;
        if (!me.ok) {
          setError(me.error);
          return;
        }
        if (!billsRes.ok) {
          setError(billsRes.error);
          return;
        }
        if (summaryRes.ok) setSaldo(summaryRes.data.saldo);
        setBills(billsRes.data);
        setActiveBill(billsRes.data[0] ?? null);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton lines={7} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="cipher-card p-5 text-sm font-semibold text-[#FF0020]">
        {error}
      </div>
    );
  }

  const status = activeBill?.status ?? "belum_bayar";
  const alreadyPaid = bills.filter((b) => b.status === "lunas").reduce((acc, b) => acc + b.nominal, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="cipher-hero cipher-card relative bg-[#0F1432] p-5 text-white">
          <div className="cipher-binary absolute inset-0" />
          <div className="relative">
            <div className="cipher-th text-white/70">Saldo Kas Kelas</div>
            <div className="mt-2 cipher-num text-3xl font-black">{formatRupiah(saldo)}</div>
            <div className="mt-2 text-xs font-semibold text-white/70">Saldo berjalan dari transaksi terverifikasi</div>
          </div>
        </div>

        <div className="cipher-card p-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="cipher-th">Status Tagihan Periode Aktif</div>
              <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">{formatRupiah(activeBill?.nominal ?? 0)}</div>
              <div className="mt-1 text-xs font-semibold text-[#6B6B7F]">Periode: {activeBill?.periode?.label ?? "-"}</div>
            </div>
            <StatusBadge status={status} />
          </div>

          <div className="mt-4">
            {status === "belum_bayar" || status === "ditolak" ? (
              <div className="text-xs font-semibold text-[#FF0020]">Klik panel pembayaran di bawah</div>
            ) : (
              <div className="text-xs font-semibold text-[#15803D]">Selesai verifikasi</div>
            )}
          </div>
        </div>
      </div>

      <MemberPaymentPanel />

      <div className="cipher-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="cipher-th">Total Sudah Dibayar</div>
            <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">{formatRupiah(alreadyPaid)}</div>
          </div>
          <Button variant="outline" className="h-10 border-[#0F1432]/20" onClick={() => router.push("/riwayat")}>
            Lihat Riwayat
          </Button>
        </div>
      </div>
    </div>
  );
}
