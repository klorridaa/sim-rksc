"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { AuthGate } from "@/components/app/AuthGate";
import { MemberPaymentPanel } from "@/components/app/MemberPaymentPanel";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatRupiah } from "@/lib/format";
import { apiGetDashboard, apiGetMe } from "@/lib/api-client";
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
        const [me, dash] = await Promise.all([apiGetMe(), apiGetDashboard()]);
        if (!mounted) return;
        if (!me.ok) {
          setError(me.error);
          return;
        }
        if (!dash.ok) {
          setError(dash.error);
          return;
        }
        if ("bills" in dash.data) {
          setSaldo(dash.data.summary.saldo);
          setBills(dash.data.bills);
          setActiveBill(dash.data.bills[0] ?? null);
        }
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
        <div className="cipher-hero cipher-card relative bg-[#0F1432] p-4 text-white md:p-5">
          <div className="cipher-binary absolute inset-0" />
          <div className="relative">
            <div className="cipher-th text-white/70">Saldo Kas Kelas</div>
            <div className="mt-2 cipher-num text-2xl font-black sm:text-3xl">{formatRupiah(saldo)}</div>
            <div className="mt-2 text-xs font-semibold text-white/70">Saldo berjalan dari transaksi terverifikasi</div>
          </div>
        </div>

        <div className="cipher-card p-4 md:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="cipher-th">Status Tagihan Periode Aktif</div>
              <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">{formatRupiah(activeBill?.nominal ?? 0)}</div>
              <div className="mt-1 text-xs font-semibold text-[#6B6B7F]">Periode: {activeBill?.periode?.label ?? "-"}</div>
            </div>
            <StatusBadge status={status} className="shrink-0" />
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

      <div className="cipher-card p-4 md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="cipher-th">Total Sudah Dibayar</div>
            <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">{formatRupiah(alreadyPaid)}</div>
          </div>
          <Button variant="outline" className="h-10 w-full border-[#0F1432]/20 sm:w-auto" onClick={() => router.push("/riwayat")}>
            Lihat Riwayat
          </Button>
        </div>
      </div>
    </div>
  );
}
