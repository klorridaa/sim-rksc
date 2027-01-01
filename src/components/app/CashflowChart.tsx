"use client";

import * as React from "react";
import { Area, Bar, CartesianGrid, ComposedChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { Transaction } from "@/lib/app-types";
import {
  computeQuickRange,
  formatLocalDate,
  formatRp,
  formatRpAxis,
  useCashflowData,
  type AggPoint,
  type DateRange,
} from "@/components/app/cashflow/useCashflowData";

type ChartTooltipPayload = { payload?: AggPoint };

function ChartTooltip({ active, payload }: { active?: boolean; payload?: readonly ChartTooltipPayload[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div className="rounded-none border border-border bg-white px-3 py-2 shadow" style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}>
      <div className="text-[11px] text-muted-foreground">{formatLocalDate(row.key)}</div>
      <div className="mt-1 space-y-1">
        <div className="flex items-center justify-between gap-4"><span className="text-[11px] font-semibold text-muted-foreground">Pemasukan</span><span className="text-[12px] font-bold text-emerald-600">{formatRp(row.masuk)}</span></div>
        <div className="flex items-center justify-between gap-4"><span className="text-[11px] font-semibold text-muted-foreground">Pengeluaran</span><span className="text-[12px] font-bold text-destructive">{formatRp(row.keluar)}</span></div>
        <div className="flex items-center justify-between gap-4"><span className="text-[11px] font-semibold text-muted-foreground">Saldo</span><span className="text-[12px] font-bold text-accent">{formatRp(row.saldo)}</span></div>
      </div>
    </div>
  );
}

export function CashflowChart({ transactions, range, onRangeChange }: { transactions: Transaction[]; range: DateRange; onRangeChange: (next: DateRange) => void }) {
  const { mode, enabled, setEnabled, setModeAndDefaults, points, quickActive, yDomain, showDots } = useCashflowData(transactions, range);
  const totals = React.useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    for (const p of points) { masuk += p.masuk; keluar += p.keluar; }
    const saldoAkhir = points.length ? points[points.length - 1].saldo : 0;
    return { masuk, keluar, saldoAkhir };
  }, [points]);

  return (
    <div className="w-full">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="cipher-th">Tren saldo & pemasukan/pengeluaran</div>
          <div className="mt-1 text-xs text-muted-foreground">Crosshair + tooltip, sinkron Dari–Sampai</div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
          <div className="flex flex-wrap gap-2">
            {(["7H", "30H", "90H", "1T", "semua"] as const).map((k) => {
              const label = k === "semua" ? "Semua" : k;
              const active = k === quickActive;
              return (
                <button key={k} type="button" className={"h-9 rounded-none border px-3 text-xs font-semibold transition " + (active ? "border-accent bg-accent/10 text-primary" : "border-border bg-transparent text-primary hover:bg-muted")} onClick={() => onRangeChange(computeQuickRange(k))}>
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Mode</div>
            <div className="flex gap-2">
              <button type="button" className={"h-9 rounded-none border px-3 text-xs font-semibold " + (mode === "saldo" ? "border-accent bg-accent/10" : "border-border bg-transparent hover:bg-muted")} onClick={() => setModeAndDefaults("saldo")}>Saldo (Area)</button>
              <button type="button" className={"h-9 rounded-none border px-3 text-xs font-semibold " + (mode === "arusKas" ? "border-accent bg-accent/10" : "border-border bg-transparent hover:bg-muted")} onClick={() => setModeAndDefaults("arusKas")}>Arus Kas</button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <div className="rounded-none border border-border bg-white px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total Pemasukan</div>
          <div className="mt-1 cipher-num text-base font-bold text-emerald-600">{formatRp(totals.masuk)}</div>
        </div>
        <div className="rounded-none border border-border bg-white px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Total Pengeluaran</div>
          <div className="mt-1 cipher-num text-base font-bold text-destructive">{formatRp(totals.keluar)}</div>
        </div>
        <div className="rounded-none border border-border bg-white px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Saldo Akhir</div>
          <div className="mt-1 cipher-num text-base font-bold text-primary">{formatRp(totals.saldoAkhir)}</div>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="mt-3 flex h-[260px] items-center justify-center rounded-none border border-dashed border-border bg-white">
          <div className="text-center">
            <div className="cipher-num text-sm font-bold text-primary">Belum ada data</div>
            <div className="mt-1 text-xs text-muted-foreground">Tidak ada transaksi pada rentang tanggal ini.</div>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-none border border-border bg-white p-3">
          <div className="relative h-[260px] md:h-[280px]">
            <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-2">
              <button type="button" className={"h-8 rounded-none border px-3 text-xs font-semibold " + (enabled.masuk ? "border-emerald-500 bg-emerald-500/10 text-primary" : "border-border bg-transparent text-primary hover:bg-muted")} onClick={() => setEnabled((e) => ({ ...e, masuk: !e.masuk }))} disabled={mode !== "arusKas"}>Pemasukan</button>
              <button type="button" className={"h-8 rounded-none border px-3 text-xs font-semibold " + (enabled.keluar ? "border-destructive bg-destructive/10 text-primary" : "border-border bg-transparent text-primary hover:bg-muted")} onClick={() => setEnabled((e) => ({ ...e, keluar: !e.keluar }))} disabled={mode !== "arusKas"}>Pengeluaran</button>
              <button type="button" className={"h-8 rounded-none border px-3 text-xs font-semibold " + (enabled.saldo ? "border-accent bg-accent/10 text-primary" : "border-border bg-transparent text-primary hover:bg-muted")} onClick={() => setEnabled((e) => ({ ...e, saldo: !e.saldo }))} disabled={mode !== "saldo"}>Saldo</button>
            </div>

            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={points} margin={{ top: 44, right: 16, left: 8, bottom: 8 }}>
                <defs>
                  <linearGradient id="saldoFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--accent)" stopOpacity={0.03} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={{ stroke: "var(--border)" }} minTickGap={24} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} allowDecimals={false} domain={yDomain} tickFormatter={formatRpAxis} width={96} />
                <Tooltip cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4", strokeWidth: 1 }} content={<ChartTooltip />} isAnimationActive={false} />
                {mode === "saldo" && yDomain[0] < 0 && yDomain[1] > 0 ? <ReferenceLine y={0} stroke="var(--border)" strokeDasharray="4 4" /> : null}
                {mode === "arusKas" && enabled.masuk ? <Bar dataKey="masuk" name="Pemasukan" fill="var(--color-emerald-500, #10B981)" radius={[0, 0, 0, 0]} maxBarSize={40} isAnimationActive={false} /> : null}
                {mode === "arusKas" && enabled.keluar ? <Bar dataKey="keluar" name="Pengeluaran" fill="var(--destructive)" radius={[0, 0, 0, 0]} maxBarSize={40} isAnimationActive={false} /> : null}
                {mode === "saldo" && enabled.saldo ? <Area type="monotone" dataKey="saldo" name="Saldo" stroke="var(--accent)" strokeWidth={2} fill="url(#saldoFill)" dot={showDots ? { r: 4, fill: "var(--accent)", stroke: "var(--color-base)", strokeWidth: 2 } : false} activeDot={{ r: 5, fill: "var(--accent)", stroke: "var(--color-base)", strokeWidth: 2 }} isAnimationActive={false} /> : null}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
