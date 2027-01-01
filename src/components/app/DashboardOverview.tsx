"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Inbox, Plus } from "lucide-react";
import { toast } from "sonner";

import { KasOverviewCards } from "@/components/app/KasOverviewCards";
import { EmptyState } from "@/components/app/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { exportAdminTransactionsCsv, exportAdminTransactionsExcel, exportAdminTransactionsPdf } from "@/lib/adminExports";
import type { Transaction } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";

const CashflowChart = dynamic(() => import("@/components/app/CashflowChart").then((m) => m.CashflowChart), {
  ssr: false,
  loading: () => (
    <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">
      <div className="h-5 w-40 animate-pulse rounded bg-border" />
      <div className="mt-4 h-[260px] animate-pulse rounded-[8px] bg-muted" />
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

export function DashboardOverview({
  transactions,
  variant,
}: {
  transactions: Transaction[];
  variant: "admin" | "member";
}) {
  const [range, setRange] = React.useState<DateRange>({ from: "", to: "" });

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

  const secondaryBtn = "h-10 rounded-[6px] border border-border bg-white text-primary hover:bg-muted";
  const primaryBtn = "h-10 rounded-[6px] bg-accent px-4 font-semibold text-primary hover:bg-accent/90";

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Transparansi</p>
        <h2 className="mt-2 text-lg font-bold tracking-[-0.02em] text-primary" style={{ fontFamily: "var(--font-display)" }}>
          Ringkasan Kas Kelas
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {variant === "admin" ? "Ringkasan transaksi dan kas kelas." : "Saldo dan arus kas kelas (agregat, tanpa data pribadi anggota lain)."}
        </p>
      </div>

      <KasOverviewCards
        saldo={filteredKpi.saldo}
        totalMasuk={filteredKpi.totalMasuk}
        totalKeluar={filteredKpi.totalKeluar}
      />

      {variant === "admin" ? (
        <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
            <div className="min-w-0">
              <div className="text-sm font-bold text-primary">Filter & Ekspor</div>
              <div className="mt-1 text-xs text-muted-foreground">Atur rentang tanggal, lalu ekspor data terfilter.</div>
            </div>
            <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
              <div className="grid grid-cols-2 gap-3 sm:flex sm:items-end">
                <label className="min-w-0 space-y-1 sm:w-[170px]">
                  <span className="text-xs font-semibold text-muted-foreground">Dari</span>
                  <Input type="date" className="w-full rounded-[6px] border-border bg-muted" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
                </label>
                <label className="min-w-0 space-y-1 sm:w-[170px]">
                  <span className="text-xs font-semibold text-muted-foreground">Sampai</span>
                  <Input type="date" className="w-full rounded-[6px] border-border bg-muted" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
                </label>
                <Button variant="outline" className={secondaryBtn} onClick={() => setRange({ from: "", to: "" })}>
                  Reset
                </Button>
              </div>
              <div className="flex items-center gap-2 sm:gap-3 lg:pl-3 lg:border-l lg:border-border">
                <span className="hidden text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground sm:inline">Ekspor</span>
                <div className="grid w-full grid-cols-3 gap-2 sm:flex">
                  <Button className={primaryBtn} onClick={() => doExport("excel")}>Ekspor Excel</Button>
                  <Button variant="outline" className={secondaryBtn} onClick={() => doExport("pdf")}>Ekspor PDF</Button>
                  <Button variant="outline" className={secondaryBtn} onClick={() => doExport("csv")}>Ekspor CSV</Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      <CashflowChart transactions={filtered} range={range} onRangeChange={setRange} />

      {variant === "admin" ? (
        <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="text-sm font-bold text-primary">Ringkasan transaksi (terfilter)</div>
            <div className="text-xs text-muted-foreground">{filtered.length} item</div>
          </div>
          <div className="mt-4">
            {filtered.length === 0 ? (
              <EmptyState
                icon={<Inbox className="size-5" aria-hidden="true" />}
                title="Belum ada transaksi"
                description="Tidak ada transaksi pada rentang tanggal yang dipilih. Coba ubah filter atau tambah transaksi baru."
                action={
                  <Link href="/dashboard/admin/transaksi" className="inline-flex h-9 items-center gap-2 rounded-[6px] bg-accent px-4 text-sm font-semibold text-primary hover:bg-accent/90">
                    <Plus className="size-4" aria-hidden="true" />
                    Tambah Transaksi
                  </Link>
                }
              />
            ) : (
              <>
                <div className="space-y-3 sm:hidden">
                  {filtered.slice(0, 10).map((t) => (
                    <div key={t.id} className="rounded-[12px] border border-border bg-muted p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs text-muted-foreground">{t.tanggalISO ? new Date(t.tanggalISO).toLocaleString("id-ID") : "-"}</div>
                          <div className="mt-0.5 text-sm font-bold text-primary break-words">{t.kategori}</div>
                        </div>
                        <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t.tipe}</span>
                      </div>
                      <div className="mt-2 text-base font-bold text-primary cipher-num">{formatRupiah(t.nominal)}</div>
                      {t.keterangan ? <div className="mt-1 text-xs text-muted-foreground break-words">{t.keterangan}</div> : null}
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
                        <tr key={t.id} className="border-t border-border">
                          <td className="py-3 text-sm text-muted-foreground">{t.tanggalISO ? new Date(t.tanggalISO).toLocaleString("id-ID") : "-"}</td>
                          <td className="py-3 text-sm font-semibold text-primary">{t.tipe}</td>
                          <td className="py-3 text-sm font-semibold text-primary">{t.kategori}</td>
                          <td className="py-3 text-sm font-semibold text-primary cipher-num">{formatRupiah(t.nominal)}</td>
                          <td className="py-3 text-sm text-muted-foreground">{t.keterangan}</td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
                {filtered.length > 10 ? <div className="mt-3 text-xs text-muted-foreground">Tampilkan 10 data terbaru. Export pakai seluruh data terfilter.</div> : null}
              </>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
