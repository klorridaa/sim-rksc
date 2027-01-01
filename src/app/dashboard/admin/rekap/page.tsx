"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { KaskelasCard, KaskelasPageHeader, formatRupiahBulat, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { StatusMatrix } from "@/components/app/kaskelas/StatusMatrix";
import { StatusMonitorBoard } from "@/components/app/kaskelas/StatusMonitorBoard";
import { formatShortDate } from "@/lib/kaskelas-logic";

export default function AdminRekapPage() {
  return (
    <AuthGate>
      <RekapInner />
    </AuthGate>
  );
}

function RekapInner() {
  const { data, loading, error } = useKaskelas();
  const [query, setQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"tunggakan" | "nama">("tunggakan");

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
        subtitle={data ? `${(data.settings.mode_periode ?? "harian") === "mingguan" ? "Minggu berjalan" : "Hari kas berjalan"}: ${data.workingDays} ${(data.settings.mode_periode ?? "harian") === "mingguan" ? "minggu" : "hari kerja"}` : undefined}
      />

      {error ? (
        <div className="rounded-[10px] border border-destructive/20 bg-destructive/5 p-4 text-sm font-semibold text-destructive">
          Gagal memuat data rekap: {error}
        </div>
      ) : null}

      {data ? <StatusMatrix snapshot={data} /> : null}

      <KaskelasCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="cipher-title text-base font-bold text-primary">Tabel Rekap Siswa</h2>
            <p className="cipher-sub text-xs text-muted-foreground">Urut penunggak terbanyak secara default</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari siswa / no absen"
              aria-label="Cari siswa rekap"
              className="cipher-input h-9 w-48 rounded-[6px] border border-border bg-white px-3 text-xs text-primary"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "tunggakan" | "nama")}
              aria-label="Urutkan rekap"
              className="cipher-input h-9 rounded-[6px] border border-border bg-white px-3 text-xs font-semibold text-primary"
            >
              <option value="tunggakan">Tunggakan terbanyak</option>
              <option value="nama">Nama A–Z</option>
            </select>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-muted text-[11px] font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left">Siswa</th>
                <th className="px-3 py-2.5 text-left">Lunas s/d</th>
                <th className="px-3 py-2.5 text-right">Total Bayar</th>
                <th className="px-3 py-2.5 text-right">{(data?.settings.mode_periode ?? "harian") === "mingguan" ? "Minggu Terbayar" : "Hari Terbayar"}</th>
                <th className="px-3 py-2.5 text-right">{(data?.settings.mode_periode ?? "harian") === "mingguan" ? "Tunggakan (Minggu)" : "Tunggakan Hari"}</th>
                <th className="px-3 py-2.5 text-right">Tunggakan Rp</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Memuat…</td></tr>
              ) : error ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-destructive">Data gagal dimuat.</td></tr>
              ) : recap.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">Belum ada data siswa</td></tr>
              ) : (
                recap.map((item) => (
                  <tr key={item.studentId} className="border-b border-border">
                    <td className="px-3 py-2.5">
                      <p className="font-bold text-primary">{item.nama}</p>
                      <p className="cipher-num text-[10px] text-muted-foreground">No. {item.nis || "-"}</p>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{item.coverSampai ? formatShortDate(item.coverSampai) : "-"}</td>
                    <td className="cipher-num px-3 py-2.5 text-right font-bold text-primary">{formatRupiahBulat(item.totalBayar)}</td>
                    <td className="cipher-num px-3 py-2.5 text-right text-muted-foreground">{item.paidDays}</td>
                    <td className="cipher-num px-3 py-2.5 text-right text-muted-foreground">{item.outstandingDays}</td>
                    <td className={`cipher-num px-3 py-2.5 text-right font-bold ${item.outstandingAmount > 0 ? "text-destructive" : "text-emerald-600"}`}>
                      {formatRupiahBulat(item.outstandingAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </KaskelasCard>

      {data ? <StatusMonitorBoard recap={data.recap} modePeriode={data.settings.mode_periode ?? "harian"} /> : null}
    </div>
  );
}
