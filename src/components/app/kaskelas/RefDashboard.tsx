"use client";

import { useMemo } from "react";
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatShortDate, type KaskelasSnapshot } from "@/lib/kaskelas-logic";
import { KaskelasCard, formatRupiahBulat } from "@/components/app/kaskelas/KaskelasUI";
import { StatusMonitorBoard } from "@/components/app/kaskelas/StatusMonitorBoard";

type TrendRow = { label: string; masuk: number; keluar: number; masukKumulatif: number; keluarKumulatif: number };

function formatRpAxis(v: number) {
  const n = Math.round(v);
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `Rp ${(n / 1_000_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}M`;
  if (abs >= 1_000_000) return `Rp ${(n / 1_000_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}jt`;
  if (abs >= 1_000) return `Rp ${(n / 1_000).toLocaleString("id-ID", { maximumFractionDigits: 1 })}rb`;
  return `Rp ${n.toLocaleString("id-ID")}`;
}

function TrendTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: TrendRow }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-none border border-border bg-white px-3 py-2 shadow">
      <div className="text-[11px] text-muted-foreground">{row.label}</div>
      <div className="mt-1 space-y-1">
        <div className="flex items-center justify-between gap-4"><span className="text-[11px] font-semibold text-muted-foreground">Pemasukan (hari)</span><span className="cipher-num text-[12px] font-bold text-emerald-600">{formatRupiahBulat(row.masuk)}</span></div>
        <div className="flex items-center justify-between gap-4"><span className="text-[11px] font-semibold text-muted-foreground">Pengeluaran (hari)</span><span className="cipher-num text-[12px] font-bold text-destructive">{formatRupiahBulat(row.keluar)}</span></div>
        <div className="flex items-center justify-between gap-4"><span className="text-[11px] font-semibold text-muted-foreground">Pemasukan (kumulatif)</span><span className="cipher-num text-[12px] font-bold text-emerald-700">{formatRupiahBulat(row.masukKumulatif)}</span></div>
        <div className="flex items-center justify-between gap-4"><span className="text-[11px] font-semibold text-muted-foreground">Pengeluaran (kumulatif)</span><span className="cipher-num text-[12px] font-bold text-red-700">{formatRupiahBulat(row.keluarKumulatif)}</span></div>
      </div>
    </div>
  );
}

export function RefDashboard({ snapshot }: { snapshot: KaskelasSnapshot }) {
  const chartData = useMemo<TrendRow[]>(() => {
    const rows: TrendRow[] = [];
    let masukKumulatif = 0;
    let keluarKumulatif = 0;
    for (const t of snapshot.trend) {
      masukKumulatif += t.masuk;
      keluarKumulatif += t.keluar;
      rows.push({ label: t.label, masuk: t.masuk, keluar: t.keluar, masukKumulatif, keluarKumulatif });
    }
    return rows;
  }, [snapshot.trend]);
  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-3">
        <KaskelasCard className="lg:col-span-2">
          <div>
            <h2 className="cipher-title text-base font-bold text-primary">Performa Kas</h2>
          </div>
          <div className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total Saldo Kas</p>
            <p className="cipher-num mt-2 text-3xl font-bold text-primary">{formatRupiahBulat(snapshot.saldoKas)}</p>
          </div>
          <div className="mt-6">
            <div className="h-[180px] min-h-[180px] w-full sm:h-[220px] sm:min-h-[220px]">
              {chartData.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                    <defs>
                      <linearGradient id="kasMasuk" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#16a34a" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#16a34a" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="kasKeluar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#dc2626" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#dc2626" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} minTickGap={24} />
                    <YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} axisLine={false} tickLine={false} tickFormatter={formatRpAxis} width={52} allowDecimals={false} />
                    <Tooltip content={<TrendTooltip />} cursor={{ stroke: "var(--border)", strokeDasharray: "4 4" }} />
                    <Legend verticalAlign="bottom" align="center" iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
                    <Area type="monotone" dataKey="masukKumulatif" name="Pemasukan" stroke="#16a34a" strokeWidth={2.5} fill="url(#kasMasuk)" fillOpacity={1} dot={{ r: 4, fill: "#ffffff", stroke: "#16a34a", strokeWidth: 2 }} activeDot={{ r: 6 }} />
                    <Area type="monotone" dataKey="keluarKumulatif" name="Pengeluaran" stroke="#dc2626" strokeWidth={2.5} fill="url(#kasKeluar)" fillOpacity={1} dot={{ r: 4, fill: "#ffffff", stroke: "#dc2626", strokeWidth: 2 }} activeDot={{ r: 6 }} />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-xs text-muted-foreground">Belum ada pergerakan kas untuk divisualisasikan.</p>
              )}
            </div>
          </div>
        </KaskelasCard>

        <KaskelasCard>
          <div className="mb-4">
            <h2 className="cipher-title text-base font-bold text-primary">Transaksi Terbaru</h2>
          </div>
          <ul className="space-y-3 text-sm">
            {snapshot.latestPayments.length === 0 ? (
              <li className="text-muted-foreground">Belum ada transaksi kas</li>
            ) : (
              snapshot.latestPayments.map((p) => {
                const student = snapshot.students.find((s) => s.id === p.student_id);
                return (
                  <li key={p.id} className="flex items-center gap-3">
                    <span className="size-2 shrink-0 rounded-none bg-accent" />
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
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <KaskelasCard>
          <div className="mb-4">
            <h2 className="cipher-title text-base font-bold text-primary">Penunggak Tertinggi</h2>
          </div>
          {snapshot.topDebtors.length === 0 ? (
            <p className="rounded-none bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">Semua siswa aman</p>
          ) : (
            <ul className="space-y-3">
              {snapshot.topDebtors.map((item) => (
                <li key={item.studentId} className="flex items-center justify-between gap-2 rounded-none border border-destructive/20 px-3 py-2.5">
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

        <div className="lg:col-span-2">
          <StatusMonitorBoard recap={snapshot.recap} modePeriode={snapshot.settings.mode_periode ?? "harian"} />
        </div>
      </div>
    </div>
  );
}
