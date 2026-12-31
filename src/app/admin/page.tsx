"use client";

import * as React from "react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { KpiCard } from "@/components/app/Admin/KpiCard";
import { CashflowChart } from "@/components/CashflowChart";
import { EmptyState } from "@/components/app/EmptyState";
import { exportAdminTransactionsCsv, exportAdminTransactionsExcel, exportAdminTransactionsPdf } from "@/lib/adminExports";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";

import { apiGetDashboard } from "@/lib/api-client";
import type { Transaction } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";

type DateRange = { from: string; to: string };

function parseIsoDateToMs(dateStr: string, endOfDay: boolean) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split("-").map((x) => Number(x));
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0);
  return dt.getTime();
}

export default function AdminOverviewPage() {
  return (
    <AuthGate role="admin">
      <AdminOverviewInner />
    </AuthGate>
  );
}

function AdminOverviewInner() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [summary, setSummary] = useState<{ saldo: number; totalMasuk: number; totalKeluar: number; pendingVerifikasi: number } | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);

  const [range, setRange] = useState<DateRange>({ from: "", to: "" });

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiGetDashboard();
        if (!mounted) return;
        if (!res.ok) {
          setError(res.error);
          return;
        }
        if ("recentTransactions" in res.data) {
          const { saldo, totalMasuk, totalKeluar, pendingVerifikasi } = res.data.summary;
          setSummary({ saldo, totalMasuk, totalKeluar, pendingVerifikasi });
          setTransactions(res.data.recentTransactions);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Gagal memuat data");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = useMemo(() => {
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

  const filteredKpi = useMemo(() => {
    let totalMasuk = 0;
    let totalKeluar = 0;

    for (const t of filtered) {
      if (t.tipe === "masuk") totalMasuk += t.nominal;
      if (t.tipe === "keluar") totalKeluar += t.nominal;
    }

    return {
      totalMasuk,
      totalKeluar,
      saldo: totalMasuk - totalKeluar,
    };
  }, [filtered]);

  async function doExport(kind: "pdf" | "csv" | "excel") {
    if (!filtered.length) {
      toast.error("Tidak ada transaksi untuk diekspor");
      return;
    }
    const base = `admin-transaksi-${range.from || "start"}-${range.to || "end"}`;
    try {
      if (kind === "csv") await exportAdminTransactionsCsv(filtered, base);
      if (kind === "pdf") await exportAdminTransactionsPdf(filtered, base);
      if (kind === "excel") await exportAdminTransactionsExcel(filtered, base);
      toast.success("Ekspor selesai");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Ekspor gagal");
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Admin Overview</h1>
          <p className="mt-2 text-sm text-[#6B6B6B]">Ringkasan transaksi dan kas</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-5" />
          <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-5" />
          <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-5" />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-5 text-sm font-semibold text-[#FF0020]">{error ?? "Gagal memuat data"}</div>
    );
  }

  const secondaryBtn = "h-10 rounded-[6px] border border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Admin Overview</h1>
        <p className="mt-2 text-sm text-[#6B6B6B]">Ringkasan transaksi dan kas</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <KpiCard label="Saldo Berjalan" value={formatRupiah(filteredKpi.saldo)} />
        <KpiCard label="Total Masuk" value={formatRupiah(filteredKpi.totalMasuk)} />
        <KpiCard label="Total Keluar" value={formatRupiah(filteredKpi.totalKeluar)} />
      </div>

      <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-1">
            <div className="text-sm font-bold text-[#0F1432]">Filter rentang tanggal</div>
            <div className="text-xs text-[#6B6B6B]">Mempengaruhi grafik + ekspor</div>
          </div>

          <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end">
            <div className="grid w-full grid-cols-2 gap-3 md:flex">
              <div className="min-w-0 space-y-1 md:w-[160px]">
                <div className="text-xs font-semibold text-[#6B6B6B]">Dari</div>
                <Input type="date" className="w-full rounded-[6px] border-[#E8E8EC]" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
              </div>
              <div className="min-w-0 space-y-1 md:w-[160px]">
                <div className="text-xs font-semibold text-[#6B6B6B]">Sampai</div>
                <Input type="date" className="w-full rounded-[6px] border-[#E8E8EC]" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
              </div>
            </div>

            <div className="grid w-full grid-cols-2 gap-2 md:flex md:flex-wrap">
              <Button variant="outline" className={secondaryBtn} onClick={() => setRange({ from: "", to: "" })}>
                Reset
              </Button>
              <Button variant="outline" className={secondaryBtn} onClick={() => doExport("pdf")}>
                Ekspor PDF
              </Button>
              <Button variant="outline" className={secondaryBtn} onClick={() => doExport("excel")}>
                Ekspor Excel
              </Button>
              <Button variant="outline" className={secondaryBtn} onClick={() => doExport("csv")}>
                Ekspor CSV
              </Button>
            </div>
          </div>
        </div>
      </div>

      <CashflowChart
        transactions={filtered}
        range={range}
        onRangeChange={(next) => {
          setRange(next);
        }}
      />

      <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">
        <div className="flex items-center justify-between gap-4">
          <div className="text-sm font-bold text-[#0F1432]">Ringkasan transaksi (terfilter)</div>
          <div className="text-xs text-[#6B6B6B]">{filtered.length} item</div>
        </div>

        <div className="mt-4">
          {filtered.length === 0 ? (
            <EmptyState
              title="Belum ada transaksi"
              description="Tidak ada transaksi pada rentang tanggal yang dipilih."
            />
          ) : (
            <>
              <div className="space-y-3 sm:hidden">
                {filtered.slice(0, 10).map((t) => (
                  <div key={t.id} className="rounded-[12px] border border-[#E8E8EC] bg-[#FAFAFA] p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs text-[#6B6B6B]">
                          {t.tanggalISO ? new Date(t.tanggalISO).toLocaleString("id-ID") : "-"}
                        </div>
                        <div className="mt-0.5 text-sm font-bold text-[#0F1432] break-words">{t.kategori}</div>
                      </div>
                      <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-[#6B6B6B]">{t.tipe}</span>
                    </div>
                    <div className="mt-2 text-base font-bold text-[#0F1432] cipher-num">{formatRupiah(t.nominal)}</div>
                    {t.keterangan ? <div className="mt-1 text-xs text-[#6B6B6B] break-words">{t.keterangan}</div> : null}
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto sm:block">
                <Table>
                  <thead>
                    <tr className="text-left cipher-th">
                      <th className="min-w-[140px]">Tanggal</th>
                      <th className="min-w-[90px]">Tipe</th>
                      <th className="min-w-[160px]">Kategori</th>
                      <th className="min-w-[120px]">Nominal</th>
                      <th className="min-w-[260px]">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice(0, 10).map((t) => (
                      <tr key={t.id} className="border-t border-[#E8E8EC]">
                        <td className="py-3 text-sm text-[#6B6B6B]">
                          {t.tanggalISO ? new Date(t.tanggalISO).toLocaleString("id-ID") : "-"}
                        </td>
                        <td className="py-3 text-sm font-semibold text-[#0F1432]">{t.tipe}</td>
                        <td className="py-3 text-sm font-semibold text-[#0F1432]">{t.kategori}</td>
                        <td className="py-3 text-sm font-semibold text-[#0F1432] cipher-num">
                          {formatRupiah(t.nominal)}
                        </td>
                        <td className="py-3 text-sm text-[#6B6B6B]">{t.keterangan}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              {filtered.length > 10 ? <div className="mt-3 text-xs text-[#6B6B6B]">Tampilkan 10 data terbaru. Export pakai seluruh data terfilter.</div> : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
