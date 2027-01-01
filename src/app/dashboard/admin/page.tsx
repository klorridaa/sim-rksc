"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { DashboardOverview } from "@/components/app/DashboardOverview";
import { RefDashboard } from "@/components/app/kaskelas/RefDashboard";
import { useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { apiGetDashboard } from "@/lib/api-client";
import type { Transaction } from "@/lib/app-types";

export default function AdminOverviewPage() {
  return (
    <AuthGate role="admin">
      <AdminOverviewInner />
    </AuthGate>
  );
}

function AdminOverviewInner() {
  const kaskelas = useKaskelas();
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiGetDashboard();
        if (!mounted) return;
        if (!res.ok) { setError(res.error); return; }
        if ("recentTransactions" in res.data) setTransactions(res.data.recentTransactions);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal memuat data");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => { mounted = false; };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Dashboard</p>
          <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>Admin Overview</h1>
          <p className="mt-2 text-sm text-muted-foreground">Ringkasan transaksi dan kas</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-[120px] rounded-[12px] border border-border bg-white md:col-span-2 md:row-span-2 md:h-auto" />
          <div className="h-[100px] rounded-[12px] border border-border bg-white" />
          <div className="h-[100px] rounded-[12px] border border-border bg-white" />
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="rounded-[12px] border border-destructive/20 bg-destructive/5 p-5 text-sm font-semibold text-destructive">{error}</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="cipher-num text-[11px] font-bold uppercase tracking-[0.24em] text-muted-foreground">Dashboard</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="h-7 w-1 rounded-full bg-accent" aria-hidden="true" />
          <h1 className="cipher-title text-2xl font-bold tracking-[-0.03em] text-primary sm:text-[28px]">Ringkasan Kas Kelas</h1>
        </div>
        <p className="cipher-sub mt-2 pl-4 text-sm text-muted-foreground">Tahun ajar {kaskelas.data?.settings.tahun_ajar ?? "-"} · Pembaruan realtime</p>
      </div>

      {kaskelas.data ? <RefDashboard snapshot={kaskelas.data} /> : null}

      <DashboardOverview transactions={transactions} variant="admin" />
    </div>
  );
}
