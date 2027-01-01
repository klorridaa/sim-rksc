'use client';

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { KaskelasCard, KaskelasPageHeader, KaskelasStatusPill, formatRupiahBulat, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { StatusMatrix } from "@/components/app/kaskelas/StatusMatrix";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { formatShortDate, type RecapItem } from "@/lib/kaskelas-logic";

export default function AdminRekapPage() {
  return (
    <AuthGate>
      <RekapInner />
    </AuthGate>
  );
}

type Tab = "matriks" | "rekap";

function RekapInner() {
  const { data, loading, error } = useKaskelas();
  const [tab, setTab] = React.useState<Tab>("matriks");
  const [query, setQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"tunggakan" | "nama">("tunggakan");
  const [selected, setSelected] = React.useState<RecapItem | null>(null);

  const modePeriode = data?.settings.mode_periode ?? "harian";
  const unit = modePeriode === "mingguan" ? "Minggu" : "Hari";

  const recap = React.useMemo(() => {
    let rows = [...(data?.recap ?? [])];
    const q = query.trim().toLowerCase();
    if (q) rows = rows.filter((r) => r.nama.toLowerCase().includes(q) || r.nis.toLowerCase().includes(q));
    if (sortBy === "nama") rows.sort((a, b) => a.nama.localeCompare(b.nama, "id"));
    else rows.sort((a, b) => b.outstandingAmount - a.outstandingAmount);
    return rows;
  }, [data, query, sortBy]);

  return (
    <div className="space-y-5">
      <KaskelasPageHeader
        eyebrow="Monitoring"
        title="Rekap & Tunggakan"
        subtitle={data ? `${modePeriode === "mingguan" ? "Minggu berjalan" : "Hari kas berjalan"}: ${data.workingDays} ${modePeriode === "mingguan" ? "minggu" : "hari kerja"}` : undefined}
      />

      {error ? (
        <div className="rounded-[10px] border border-destructive/20 bg-destructive/5 p-4 text-sm font-semibold text-destructive">
          Gagal memuat data rekap: {error}
        </div>
      ) : null}

      <KaskelasCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-[6px] border border-border bg-muted p-0.5">
            {([
              { key: "matriks", label: "Matriks Pembayaran" },
              { key: "rekap", label: "Rekap Siswa" },
            ] as const).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`rounded-[4px] px-3 py-1.5 text-xs font-bold ${tab === t.key ? "bg-primary text-white" : "text-muted-foreground hover:text-primary"}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari siswa / NIM"
              aria-label="Cari siswa"
              className="cipher-input h-9 w-48 rounded-[6px] border border-border bg-white px-3 text-xs text-primary"
            />
            {tab === "rekap" ? (
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as "tunggakan" | "nama")}
                aria-label="Urutkan rekap"
                className="cipher-input h-9 rounded-[6px] border border-border bg-white px-3 text-xs font-semibold text-primary"
              >
                <option value="tunggakan">Tunggakan terbanyak</option>
                <option value="nama">Nama A–Z</option>
              </select>
            ) : null}
          </div>
        </div>

        {tab === "matriks" ? (
          data ? <StatusMatrix snapshot={data} query={query} /> : <p className="text-sm text-muted-foreground">Memuat…</p>
        ) : (
          <div className="max-h-[460px] overflow-auto rounded-[6px] border border-border">
            <table className="min-w-full border-separate border-spacing-0 text-xs">
              <thead>
                <tr className="text-white">
                  <th className="sticky top-0 left-0 z-30 min-w-[170px] bg-primary px-3 py-2.5 text-left font-bold whitespace-nowrap">Siswa</th>
                  <th className="sticky top-0 z-20 bg-primary px-3 py-2.5 text-left font-bold whitespace-nowrap">Lunas s/d</th>
                  <th className="sticky top-0 z-20 bg-primary px-3 py-2.5 text-right font-bold whitespace-nowrap">Total Bayar</th>
                  <th className="sticky top-0 z-20 bg-primary px-3 py-2.5 text-right font-bold whitespace-nowrap">{unit} Terbayar</th>
                  <th className="sticky top-0 z-20 bg-primary px-3 py-2.5 text-right font-bold whitespace-nowrap">Tunggakan ({unit})</th>
                  <th className="sticky top-0 z-20 bg-primary px-3 py-2.5 text-right font-bold whitespace-nowrap">Tunggakan Rp</th>
                  <th className="sticky top-0 z-20 bg-primary px-3 py-2.5 text-left font-bold whitespace-nowrap">Status</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">Memuat…</td></tr>
                ) : error ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-destructive">Data gagal dimuat.</td></tr>
                ) : recap.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">Belum ada data siswa</td></tr>
                ) : (
                  recap.map((item) => (
                    <tr
                      key={item.studentId}
                      className="cursor-pointer hover:[&>td]:bg-muted/50"
                      onClick={() => setSelected(item)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSelected(item); } }}
                      tabIndex={0}
                      role="button"
                    >
                      <td className="sticky left-0 z-10 min-w-[170px] border-b border-border bg-white px-3 py-2.5">
                        <p className="whitespace-nowrap font-bold text-primary">{item.nama}</p>
                        <p className="cipher-num whitespace-nowrap text-[10px] text-muted-foreground">NIM {item.nis || "-"}</p>
                      </td>
                      <td className="whitespace-nowrap border-b border-border bg-white px-3 py-2.5 text-muted-foreground">{item.coverSampai ? formatShortDate(item.coverSampai) : "-"}</td>
                      <td className="cipher-num whitespace-nowrap border-b border-border bg-white px-3 py-2.5 text-right font-bold text-primary">{formatRupiahBulat(item.totalBayar)}</td>
                      <td className="cipher-num whitespace-nowrap border-b border-border bg-white px-3 py-2.5 text-right text-muted-foreground">{item.paidDays}</td>
                      <td className="cipher-num whitespace-nowrap border-b border-border bg-white px-3 py-2.5 text-right text-muted-foreground">{item.outstandingDays}</td>
                      <td className={`cipher-num whitespace-nowrap border-b border-border bg-white px-3 py-2.5 text-right font-bold ${item.outstandingAmount > 0 ? "text-destructive" : "text-emerald-600"}`}>
                        {formatRupiahBulat(item.outstandingAmount)}
                      </td>
                      <td className="whitespace-nowrap border-b border-border bg-white px-3 py-2.5">
                        <KaskelasStatusPill text={item.badgeText} tone={item.badgeTone} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
            <p className="cipher-sub mt-3 text-[11px] text-muted-foreground">Klik baris siswa untuk lihat detail tunggakan.</p>
          </div>
        )}
      </KaskelasCard>

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="sm:max-w-md">
          {selected ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3 pr-8">
                <div>
                  <DialogTitle className="cipher-title text-lg font-bold text-primary">{selected.nama}</DialogTitle>
                  <p className="cipher-num mt-0.5 text-xs text-muted-foreground">NIM {selected.nis || "-"}</p>
                </div>
                <KaskelasStatusPill text={selected.badgeText} tone={selected.badgeTone} />
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-[8px] border border-border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">{selected.dateLabel}</p>
                  <p className="mt-1 font-bold text-primary">{selected.dateValue}</p>
                </div>
                <div className="rounded-[8px] border border-border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">Lunas s/d</p>
                  <p className="mt-1 font-bold text-primary">{selected.coverSampai ? formatShortDate(selected.coverSampai) : "-"}</p>
                </div>
                <div className="rounded-[8px] border border-border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">{unit} terbayar</p>
                  <p className="cipher-num mt-1 font-bold text-primary">{selected.paidDays}</p>
                </div>
                <div className="rounded-[8px] border border-border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">Tunggakan ({unit.toLowerCase()})</p>
                  <p className="cipher-num mt-1 font-bold text-destructive">{selected.outstandingDays}</p>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-[8px] border border-border p-3 text-sm">
                <span className="text-muted-foreground">Total bayar</span>
                <span className="cipher-num font-bold text-primary">{formatRupiahBulat(selected.totalBayar)}</span>
              </div>
              <div className="flex items-center justify-between rounded-[8px] border border-destructive/20 bg-destructive/5 p-3 text-sm">
                <span className="text-muted-foreground">Tunggakan</span>
                <span className="cipher-num font-bold text-destructive">{formatRupiahBulat(selected.outstandingAmount)}</span>
              </div>
              <p className="cipher-sub text-xs text-muted-foreground">{selected.detailDescription}</p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
