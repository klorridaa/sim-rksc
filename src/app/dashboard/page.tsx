"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { AuthGate } from "@/components/app/AuthGate";
import { MemberPaymentPanel } from "@/components/app/MemberPaymentPanel";
import { LoadingSkeleton } from "@/components/app/LoadingSkeleton";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Button } from "@/components/ui/button";

import { apiGetDashboard, apiGetMe } from "@/lib/api-client";
import type { Bill, Settings } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";
import { computeWeeklyRecap } from "@/lib/weekly-bills";
import { formatPeriodeShortLabel, getPeriodeKodeIni, listMingguKodeTerakhir, normalizePeriodeCode, parsePeriode } from "@/lib/period";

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

  const [bills, setBills] = React.useState<Bill[]>([]);
  const [settings, setSettings] = React.useState<Settings | null>(null);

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
          <Button variant="outline" className="h-10 w-full rounded-[6px] border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA] sm:w-auto" onClick={() => router.push("/riwayat")}>
            Lihat Riwayat
          </Button>
        </div>
      </div>
    </div>
  );
}
