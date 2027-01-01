"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatShortDate, type KaskelasSnapshot } from "@/lib/kaskelas-logic";
import { KaskelasCard, KaskelasStatusPill, formatRupiahBulat } from "@/components/app/kaskelas/KaskelasUI";
import { StatusMonitorBoard } from "@/components/app/kaskelas/StatusMonitorBoard";

function TrendTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: { label: string; value: number } }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-[8px] border border-border bg-white px-3 py-2 shadow">
      <div className="text-[11px] text-muted-foreground">{row.label}</div>
      <div className="cipher-num mt-1 text-xs font-bold text-primary">{formatRupiahBulat(row.value)}</div>
    </div>
  );
}

export function RefDashboard({ snapshot }: { snapshot: KaskelasSnapshot }) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KaskelasCard>
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Total Siswa</span>
            <KaskelasStatusPill text="Kelas" tone="navy" />
          </div>
          <p className="cipher-num mt-4 text-4xl font-bold text-primary">{snapshot.totalSiswa}</p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Aktif <span className="font-bold text-primary">{snapshot.activeStudents}</span></p>
        </KaskelasCard>

        <KaskelasCard>
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Saldo Dompet</span>
            <span className="cipher-num text-[10px] uppercase tracking-[0.2em]">Tunai</span>
          </div>
          <p className="cipher-num mt-4 text-2xl font-bold text-accent sm:text-3xl">{formatRupiahBulat(snapshot.dompet)}</p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Kas masuk terbaru</p>
        </KaskelasCard>

        <KaskelasCard>
          <p className="text-xs font-semibold text-muted-foreground">Total Saldo Kas</p>
          <p className="cipher-num mt-4 text-2xl font-bold text-emerald-600 sm:text-3xl">{formatRupiahBulat(snapshot.saldoKas)}</p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Dana berjalan</p>
        </KaskelasCard>

        <KaskelasCard>
          <p className="text-xs font-semibold text-muted-foreground">{(snapshot.settings.mode_periode ?? "harian") === "mingguan" ? "Minggu Kas Berjalan" : "Hari Kas Berjalan"}</p>
          <p className="cipher-num mt-4 text-3xl font-bold text-primary">{snapshot.workingDays} <span className="text-sm font-medium text-muted-foreground">{(snapshot.settings.mode_periode ?? "harian") === "mingguan" ? "minggu" : "hari"}</span></p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">{(snapshot.settings.mode_periode ?? "harian") === "mingguan" ? "Periode mingguan" : "Senin–Jumat"} · {snapshot.settings.tahun_ajar}</p>
        </KaskelasCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <KaskelasCard className="lg:col-span-2">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="cipher-title text-base font-bold text-primary">Performa Kas</h2>
              <p className="cipher-sub text-xs text-muted-foreground">Realisasi vs target {(snapshot.settings.mode_periode ?? "harian") === "mingguan" ? "periode mingguan berjalan" : "hari kas berjalan"}</p>
            </div>
            <div className="text-right">
              <p className="cipher-num text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Target</p>
              <p className="cipher-num text-sm font-bold text-primary">{formatRupiahBulat(snapshot.expectedKas)}</p>
            </div>
          </div>
          <div className="mt-5 flex items-baseline gap-2">
            <p className="cipher-num text-4xl font-bold text-primary">{snapshot.progressPercent}%</p>
            <span className="text-sm text-muted-foreground">realisasi kas</span>
          </div>
          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-gradient-to-r from-primary via-accent to-emerald-500" style={{ width: `${snapshot.progressPercent}%` }} />
          </div>
          <div className="mt-6">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Grafik kas 7 pembayaran terakhir</span>
              <span>{(snapshot.settings.mode_periode ?? "harian") === "mingguan" ? "Jumlah per periode" : "Jumlah harian"}</span>
            </div>
            <div className="mt-3 h-[170px] w-full">
              {snapshot.trend.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={snapshot.trend} margin={{ top: 4, right: 4, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} />
                    <Tooltip content={<TrendTooltip />} cursor={{ fill: "rgba(15,20,50,0.04)" }} />
                    <Bar dataKey="value" fill="var(--color-accent)" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted-foreground">Belum ada pergerakan kas untuk divisualisasikan.</p>
              )}
            </div>
          </div>
        </KaskelasCard>

        <KaskelasCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="cipher-title text-base font-bold text-primary">Penunggak Tertinggi</h2>
            <span className="text-xs text-muted-foreground">Top 3</span>
          </div>
          {snapshot.topDebtors.length === 0 ? (
            <p className="rounded-[8px] bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">Semua siswa aman</p>
          ) : (
            <ul className="space-y-3">
              {snapshot.topDebtors.map((item) => (
                <li key={item.studentId} className="flex items-center justify-between gap-2 rounded-[8px] border border-destructive/20 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-primary">{item.nama}</p>
                    <p className="cipher-sub text-[11px] text-muted-foreground">{item.outstandingDays} {(snapshot.settings.mode_periode ?? "harian") === "mingguan" ? "minggu" : "hari"} menunggak</p>
                  </div>
                  <span className="cipher-num shrink-0 text-sm font-bold text-destructive">{formatRupiahBulat(item.outstandingAmount)}</span>
                </li>
              ))}
            </ul>
          )}
        </KaskelasCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <KaskelasCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="cipher-title text-base font-bold text-primary">Transaksi Terbaru</h2>
            <span className="text-xs text-muted-foreground">5 terakhir</span>
          </div>
          <ul className="space-y-3 text-sm">
            {snapshot.latestPayments.length === 0 ? (
              <li className="text-muted-foreground">Belum ada transaksi kas</li>
            ) : (
              snapshot.latestPayments.map((p) => {
                const student = snapshot.students.find((s) => s.id === p.student_id);
                return (
                  <li key={p.id} className="flex items-center gap-3">
                    <span className="size-2 shrink-0 rounded-full bg-accent" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-primary">{student?.nama ?? "Siswa"}</p>
                      <p className="cipher-sub text-[11px] text-muted-foreground">{formatShortDate(p.tanggal_bayar)} · {p.metode}</p>
                    </div>
                    <span className="cipher-num text-sm font-bold text-primary">{formatRupiahBulat(p.jumlah)}</span>
                  </li>
                );
              })
            )}
          </ul>
        </KaskelasCard>

        <div className="lg:col-span-2">
          <StatusMonitorBoard recap={snapshot.recap} modePeriode={snapshot.settings.mode_periode ?? "harian"} />
        </div>
      </div>
    </div>
  );
}
