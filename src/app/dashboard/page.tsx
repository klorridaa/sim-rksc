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
import { formatPeriodeShortLabel, listMingguKodeTerakhir, normalizePeriodeCode, parsePeriode } from "@/lib/period";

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

    const mingguIniCode = normalizePeriodeCode(settings.periodeAktif);
    const parsed = parsePeriode(mingguIniCode);
    if (parsed.kind !== "weekly") return null;

    const weekCodes = listMingguKodeTerakhir(mingguIniCode, 6);
    const recap = computeWeeklyRecap({
      bills,
      weekCodes,
      mingguIniCode,
      nominalDefault: settings.period.nominalDefault,
    });

    const mingguIniCell = recap.cells.find((c) => c.periodeCode === mingguIniCode);
    return { recap, mingguIniCode, mingguIniCell };
  }, [bills, settings]);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton lines={7} />
      </div>
    );
  }

  if (error) {
    return <div className="cipher-card p-5 text-sm font-semibold text-[#FF0020]">{error}</div>;
  }

  return (
    <div className="space-y-6">
      {weeklyView ? (
        <div className="cipher-card p-4 md:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="cipher-th">Tagihan Minggu Ini</div>
              <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">
                {formatRupiah(weeklyView.mingguIniCell?.nominal ?? 0)}
              </div>
              <div className="mt-2">
                <StatusBadge status={weeklyView.mingguIniCell?.status ?? "belum_bayar"} />
              </div>
            </div>

            <div className="min-w-0 sm:text-right">
              <div className="cipher-th">Total Tunggakan</div>
              <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">
                {formatRupiah(weeklyView.recap.tunggakanTotal)}
              </div>
              <div className="mt-2 text-xs font-semibold text-[#6B6B7F]">
                dari {weeklyView.recap.tunggakanMinggu} minggu lalu
              </div>
            </div>
          </div>

          <div className="mt-5">
            <div className="text-xs font-semibold text-[#6B6B7F]">Riwayat 6 minggu</div>
            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {weeklyView.recap.cells.map((c) => (
                <div key={c.periodeCode} className="min-w-[86px] rounded-xl border bg-[#F6F6FB]/40 p-3">
                  <div className="text-[10px] font-bold text-[#0F1432]/70">{formatPeriodeShortLabel(c.periodeCode)}</div>
                  <div className="mt-2">
                    <StatusBadge status={c.status} className="justify-center w-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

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
