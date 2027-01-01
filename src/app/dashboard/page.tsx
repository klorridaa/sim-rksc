"use client";

import * as React from "react";
import Link from "next/link";

import { AuthGate } from "@/components/app/AuthGate";
import { DashboardOverview } from "@/components/app/DashboardOverview";
import { MemberPaymentPanel } from "@/components/app/MemberPaymentPanel";
import { LoadingSkeleton } from "@/components/app/LoadingSkeleton";
import { StatusBadge } from "@/components/app/StatusBadge";

import { apiGetDashboard, apiGetMe } from "@/lib/api-client";
import type { Bill, Settings, Transaction } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";
import { computeWeeklyRecap } from "@/lib/weekly-bills";
import { formatPeriodeShortLabel, getPeriodeKodeIni, listMingguKodeTerakhir, normalizePeriodeCode, parsePeriode } from "@/lib/period";

export default function DashboardPage() {
  return (
    <AuthGate>
      <DashboardInner />
    </AuthGate>
  );
}

function DashboardInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [role, setRole] = React.useState<"member" | "admin">("member");

  const [bills, setBills] = React.useState<Bill[]>([]);
  const [settings, setSettings] = React.useState<Settings | null>(null);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      try {
        setLoading(true);
        const [me, dash] = await Promise.all([apiGetMe(), apiGetDashboard()]);
        if (!mounted) return;
        if (!me.ok) { setError(me.error); return; }
        if (!dash.ok) { setError(dash.error); return; }
        setRole(me.data.role);
        if ("bills" in dash.data) {
          setBills(dash.data.bills);
          setSettings(dash.data.settings);
          setTransactions(dash.data.recentTransactions ?? []);
        } else {
          setTransactions(dash.data.recentTransactions ?? []);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => { mounted = false; };
  }, []);

  const alreadyPaid = bills.filter((b) => b.status === "lunas").reduce((acc, b) => acc + b.nominal, 0);

  const weeklyView = React.useMemo(() => {
    if (!settings) return null;
    if (settings.period.periodeTagihan !== "mingguan") return null;
    const mingguIniCode =
      normalizePeriodeCode(settings.periodeAktif) ||
      normalizePeriodeCode(getPeriodeKodeIni("mingguan", new Date()));
    const parsed = parsePeriode(mingguIniCode);
    if (parsed.kind !== "weekly") return null;
    const weekCodes = listMingguKodeTerakhir(mingguIniCode, 6);
    const recap = computeWeeklyRecap({ bills, weekCodes, mingguIniCode, nominalDefault: settings.period.nominalDefault });
    return { recap };
  }, [bills, settings]);

  if (loading) return <div className="space-y-4"><LoadingSkeleton lines={7} /></div>;
  if (error) return <div className="rounded-[12px] border border-border bg-white p-5 text-sm font-semibold text-destructive">{error}</div>;

  const isMember = role === "member";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Dashboard</p>
        <h1 className="mt-2 text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>
          {isMember ? "Dashboard" : "Admin Overview"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isMember ? "Tagihan dan ringkasan kas kelas" : "Ringkasan transaksi dan kas kelas"}
        </p>
      </div>

      {isMember ? <MemberPaymentPanel /> : null}

      {isMember && weeklyView ? (
        <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Tunggakan</div>
            <div className="mt-2 text-2xl font-bold text-primary cipher-num">{formatRupiah(weeklyView.recap.tunggakanTotal)}</div>
            <div className="mt-2 text-xs text-muted-foreground">dari {weeklyView.recap.tunggakanMinggu} minggu lalu</div>
          </div>
          <div className="mt-5">
            <div className="text-xs font-semibold text-muted-foreground">Riwayat 6 minggu</div>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {weeklyView.recap.cells.map((c) => (
                <div key={c.periodeCode} className="min-w-[86px] rounded-[12px] border border-border bg-muted p-3">
                  <div className="text-[10px] font-semibold text-muted-foreground">{formatPeriodeShortLabel(c.periodeCode)}</div>
                  <div className="mt-2"><StatusBadge status={c.status} className="justify-center w-full" /></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {isMember ? (
        <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Total Sudah Dibayar</div>
              <div className="mt-2 text-2xl font-bold text-primary cipher-num">{formatRupiah(alreadyPaid)}</div>
            </div>
            <Link href="/dashboard/riwayat" className="inline-flex h-10 w-full items-center justify-center rounded-[6px] border border-border bg-transparent px-4 text-sm font-semibold text-primary hover:bg-muted sm:w-auto">
              Lihat Riwayat
            </Link>
          </div>
        </div>
      ) : null}

      <DashboardOverview transactions={transactions} variant={isMember ? "member" : "admin"} />
    </div>
  );
}
