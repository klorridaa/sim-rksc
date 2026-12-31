"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";

import { AuthGate } from "@/components/app/AuthGate";
import { KasOverviewCards } from "@/components/app/KasOverviewCards";
import { MemberPaymentPanel } from "@/components/app/MemberPaymentPanel";
import { LoadingSkeleton } from "@/components/app/LoadingSkeleton";
import { StatusBadge } from "@/components/app/StatusBadge";

import { apiGetDashboard, apiGetMe } from "@/lib/api-client";
import type { Bill, Settings, Transaction } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";
import { computeWeeklyRecap } from "@/lib/weekly-bills";
import { formatPeriodeShortLabel, getPeriodeKodeIni, listMingguKodeTerakhir, normalizePeriodeCode, parsePeriode } from "@/lib/period";

const CashflowChart = dynamic(() => import("@/components/app/CashflowChart").then((m) => m.CashflowChart), {
  ssr: false,
  loading: () => (
    <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">
      <div className="h-5 w-40 animate-pulse rounded bg-[#E8E8EC]" />
      <div className="mt-4 h-[260px] animate-pulse rounded-[8px] bg-[#F3F3F5]" />
    </div>
  ),
});

type DateRange = { from: string; to: string };
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

function parseIsoDateToMs(dateStr: string, endOfDay: boolean) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split("-").map((x) => Number(x));
  if (!y || !m || !d) return null;
  const startOfDayWibUtcMs = Date.UTC(y, m - 1, d, 0, 0, 0, 0) - WIB_OFFSET_MS;
  return endOfDay ? startOfDayWibUtcMs + 24 * 60 * 60 * 1000 - 1 : startOfDayWibUtcMs;
}

export default function DashboardPage() {
  return (
    <AuthGate role="member">
      <DashboardInner />
    </AuthGate>
  );
}

function DashboardInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [bills, setBills] = React.useState<Bill[]>([]);
  const [settings, setSettings] = React.useState<Settings | null>(null);
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);
  const [range, setRange] = React.useState<DateRange>({ from: "", to: "" });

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
          setBills(dash.data.bills);
          setSettings(dash.data.settings);
          setTransactions(dash.data.recentTransactions ?? []);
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

  const filtered = React.useMemo(() => {
    const fromMs = parseIsoDateToMs(range.from, false);
    const toMs = parseIsoDateToMs(range.to, true);
    return transactions.filter((t) => {
      const ms = t.tanggalISO ? new Date(t.tanggalISO).getTime() : NaN;
      if (!Number.isFinite(ms)) return true;
      if (fromMs !== null && ms < fromMs) return false;
      if (toMs !== null && ms > toMs) return false;
      return true;
    });
  }, [range.from, range.to, transactions]);

  const filteredKpi = React.useMemo(() => {
    let totalMasuk = 0;
    let totalKeluar = 0;
    for (const t of filtered) {
      if (t.tipe === "masuk") totalMasuk += t.nominal;
      if (t.tipe === "keluar") totalKeluar += t.nominal;
    }
    return { saldo: totalMasuk - totalKeluar, totalMasuk, totalKeluar };
  }, [filtered]);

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
    const recap = computeWeeklyRecap({
      bills,
      weekCodes,
      mingguIniCode,
      nominalDefault: settings.period.nominalDefault,
    });

    return { recap, mingguIniCode };
  }, [bills, settings]);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton lines={7} />
      </div>
    );
  }

  if (error) {
    return <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-5 text-sm font-semibold text-[#FF0020]">{error}</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Dashboard</h1>
        <p className="mt-2 text-sm text-[#6B6B6B]">Tagihan dan riwayat kas kamu</p>
      </div>

      <MemberPaymentPanel />

      {weeklyView ? (
        <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-[#6B6B6B]">Total Tunggakan</div>
              <div className="mt-2 text-2xl font-bold text-[#0F1432] cipher-num">
                {formatRupiah(weeklyView.recap.tunggakanTotal)}
              </div>
              <div className="mt-2 text-xs text-[#6B6B6B]">
                dari {weeklyView.recap.tunggakanMinggu} minggu lalu
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="text-xs font-semibold text-[#6B6B6B]">Riwayat 6 minggu</div>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {weeklyView.recap.cells.map((c) => (
                <div key={c.periodeCode} className="min-w-[86px] rounded-[12px] border border-[#E8E8EC] bg-[#FAFAFA] p-3">
                  <div className="text-[10px] font-semibold text-[#6B6B6B]">{formatPeriodeShortLabel(c.periodeCode)}</div>
                  <div className="mt-2">
                    <StatusBadge status={c.status} className="justify-center w-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[#6B6B6B]">Total Sudah Dibayar</div>
            <div className="mt-2 text-2xl font-bold text-[#0F1432] cipher-num">{formatRupiah(alreadyPaid)}</div>
          </div>
          <Link href="/riwayat" className="inline-flex h-10 w-full items-center justify-center rounded-[6px] border border-[#E8E8EC] bg-transparent px-4 text-sm font-semibold text-[#0F1432] hover:bg-[#FAFAFA] sm:w-auto">
            Lihat Riwayat
          </Link>
        </div>
      </div>

      <section className="space-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#6B6B6B]">Transparansi</p>
          <h2 className="mt-2 text-lg font-bold tracking-[-0.02em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Ringkasan Kas Kelas</h2>
          <p className="mt-1 text-sm text-[#6B6B6B]">Saldo dan arus kas kelas (agregat, tanpa data pribadi anggota lain).</p>
        </div>

        <KasOverviewCards
          saldo={filteredKpi.saldo}
          totalMasuk={filteredKpi.totalMasuk}
          totalKeluar={filteredKpi.totalKeluar}
        />

        <CashflowChart
          transactions={filtered}
          range={range}
          onRangeChange={(next) => setRange(next)}
        />
      </section>
    </div>
  );
}
