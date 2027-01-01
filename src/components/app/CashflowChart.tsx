"use client";

import * as React from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";


import type { Transaction } from "@/lib/app-types";

type DateRange = { from: string; to: string };
type ToggleMode = "saldo" | "arusKas";
type EnabledSeries = { masuk: boolean; keluar: boolean; saldo: boolean };
type AggPoint = {
  key: string; // YYYY-MM-DD (WIB)
  label: string;
  masuk: number;
  keluar: number;
  saldo: number;
};

const JAKARTA_TZ = "Asia/Jakarta";

function formatRp(value: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

function formatRpAxis(value: number) {
  // integer Rupiah, compact-ish but clear
  const n = Math.round(value);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
}

function toDateKey(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function jakartaDateKey(dt: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
}

function formatLocalDate(key: string) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  if (!y || !m || !d) return key;
  // WIB midnight represented as UTC+7 fixed
  const ms = Date.UTC(y, m - 1, d, 0, 0, 0) - 7 * 60 * 60 * 1000;
  return new Date(ms).toLocaleDateString("id-ID", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function formatShortDate(key: string) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  if (!y || !m || !d) return key;
  const ms = Date.UTC(y, m - 1, d, 0, 0, 0) - 7 * 60 * 60 * 1000;
  return new Date(ms).toLocaleDateString("id-ID", {
    timeZone: JAKARTA_TZ,
    day: "2-digit",
    month: "short",
  });
}

function addCalendarDays(key: string, deltaDays: number) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 0, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function addCalendarYears(key: string, deltaYears: number) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  const dt = new Date(Date.UTC(y + deltaYears, m - 1, d, 0, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function computeQuickRange(kind: "7H" | "30H" | "90H" | "1T" | "semua"): DateRange {
  if (kind === "semua") return { from: "", to: "" };
  const to = jakartaDateKey(new Date());
  if (kind === "7H" || kind === "30H" || kind === "90H") {
    const days = kind === "7H" ? 7 : kind === "30H" ? 30 : 90;
    return { from: addCalendarDays(to, -(days - 1)), to };
  }
  return { from: addCalendarYears(to, -1), to };
}

function rangeIsSemua(range: DateRange) {
  return !range.from && !range.to;
}

function niceMax(value: number) {
  if (value <= 0) return 1000;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const n = value / pow;
  let niceN = 1;
  if (n <= 1) niceN = 1;
  else if (n <= 2) niceN = 2;
  else if (n <= 2.5) niceN = 2.5;
  else if (n <= 5) niceN = 5;
  else niceN = 10;
  return niceN * pow;
}

function buildDomain(points: AggPoint[], mode: ToggleMode, enabled: EnabledSeries): [number, number] {
  const values: number[] = [];
  for (const p of points) {
    if (mode === "saldo") {
      if (enabled.saldo) values.push(p.saldo);
    } else {
      if (enabled.masuk) values.push(p.masuk);
      if (enabled.keluar) values.push(p.keluar);
    }
  }
  if (values.length === 0) values.push(0);
  let min = Math.min(...values, 0);
  let max = Math.max(...values, 0);

  // Saldo mode: keep 0 baseline when all non-negative (common case).
  if (mode === "saldo" && min >= 0) min = 0;
  if (mode === "arusKas") min = 0;

  if (max === min) {
    // 1-2 points with same value: give proportional room.
    if (max === 0) {
      max = 1000;
      min = 0;
    } else if (max > 0) {
      max = niceMax(max * 1.25);
      if (min > 0) min = 0;
    } else {
      // all negative (rare)
      min = -niceMax(Math.abs(min) * 1.25);
      max = 0;
    }
  } else {
    if (max > 0) max = niceMax(max * 1.15);
    if (min < 0) min = -niceMax(Math.abs(min) * 1.15);
    else min = 0;
  }

  // Ensure integer bounds
  return [Math.floor(min), Math.ceil(max)];
}

type ChartTooltipPayload = { payload?: AggPoint };

function ChartTooltip({ active, payload }: { active?: boolean; payload?: readonly ChartTooltipPayload[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <div
      className="rounded-[8px] border border-border bg-white px-3 py-2 shadow"
      style={{ fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
    >
      <div className="text-[11px] text-muted-foreground">{formatLocalDate(row.key)}</div>
      <div className="mt-1 space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] font-semibold text-muted-foreground">Pemasukan</span>
          <span className="text-[12px] font-bold text-emerald-600">{formatRp(row.masuk)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] font-semibold text-muted-foreground">Pengeluaran</span>
          <span className="text-[12px] font-bold text-destructive">{formatRp(row.keluar)}</span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-[11px] font-semibold text-muted-foreground">Saldo</span>
          <span className="text-[12px] font-bold text-accent">{formatRp(row.saldo)}</span>
        </div>
      </div>
    </div>
  );
}

export function CashflowChart({
  transactions,
  range,
  onRangeChange,
}: {
  transactions: Transaction[];
  range: DateRange;
  onRangeChange: (next: DateRange) => void;
}) {
  const [mode, setMode] = React.useState<ToggleMode>("saldo");
  const [enabled, setEnabled] = React.useState<EnabledSeries>({ masuk: false, keluar: false, saldo: true });

  function setModeAndDefaults(nextMode: ToggleMode) {
    setMode(nextMode);
    if (nextMode === "saldo") setEnabled({ masuk: false, keluar: false, saldo: true });
    if (nextMode === "arusKas") setEnabled({ masuk: true, keluar: true, saldo: false });
  }

  const points = React.useMemo<AggPoint[]>(() => {
    const map = new Map<string, { masuk: number; keluar: number }>();

    for (const t of transactions) {
      const key = t.tanggalISO ? toDateKey(t.tanggalISO) : "";
      if (!key) continue;
      if (!map.has(key)) map.set(key, { masuk: 0, keluar: 0 });
      const cur = map.get(key)!;
      if (t.tipe === "masuk") cur.masuk += t.nominal;
      if (t.tipe === "keluar") cur.keluar += t.nominal;
    }

    const sortedKeys = [...map.keys()].sort();
    let running = 0;
    const out: AggPoint[] = [];
    for (const key of sortedKeys) {
      const v = map.get(key)!;
      running = running + v.masuk - v.keluar;
      out.push({
        key,
        label: formatShortDate(key),
        masuk: Math.round(v.masuk),
        keluar: Math.round(v.keluar),
        saldo: Math.round(running),
      });
    }
    return out;
  }, [transactions]);

  const domain = React.useMemo(() => buildDomain(points, mode, enabled), [points, mode, enabled]);

  const quickActive = React.useMemo(() => {
    if (rangeIsSemua(range)) return "semua";
    const today = jakartaDateKey(new Date());
    const { from, to } = range;
    if (!from || !to || to !== today) return "";
    if (from === addCalendarDays(today, -6)) return "7H";
    if (from === addCalendarDays(today, -29)) return "30H";
    if (from === addCalendarDays(today, -89)) return "90H";
    if (from === addCalendarYears(today, -1)) return "1T";
    return "";
  }, [range]);

  const showDots = points.length <= 2;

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
                <button
                  key={k}
                  type="button"
                  className={
                    "h-9 rounded-[999px] border px-3 text-xs font-semibold transition " +
                    (active
                      ? "border-accent bg-accent/10 text-primary"
                      : "border-border bg-transparent text-primary hover:bg-muted")
                  }
                  onClick={() => onRangeChange(computeQuickRange(k))}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Mode</div>
            <div className="flex gap-2">
              <button
                type="button"
                className={
                  "h-9 rounded-[999px] border px-3 text-xs font-semibold " +
                  (mode === "saldo" ? "border-accent bg-accent/10" : "border-border bg-transparent hover:bg-muted")
                }
                onClick={() => setModeAndDefaults("saldo")}
              >
                Saldo (Area)
              </button>
              <button
                type="button"
                className={
                  "h-9 rounded-[999px] border px-3 text-xs font-semibold " +
                  (mode === "arusKas" ? "border-accent bg-accent/10" : "border-border bg-transparent hover:bg-muted")
                }
                onClick={() => setModeAndDefaults("arusKas")}
              >
                Arus Kas
              </button>
            </div>
          </div>
        </div>
      </div>

      {points.length === 0 ? (
        <div className="mt-3 flex h-[260px] items-center justify-center rounded-[12px] border border-dashed border-border bg-white">
          <div className="text-center">
            <div className="cipher-num text-sm font-bold text-primary">Belum ada data</div>
            <div className="mt-1 text-xs text-muted-foreground">Tidak ada transaksi pada rentang tanggal ini.</div>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-[12px] border border-border bg-white p-3">
          <div className="relative h-[260px] md:h-[280px]">
            <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-2">
              <button
                type="button"
                className={
                  "h-8 rounded-[999px] border px-3 text-xs font-semibold " +
                  (enabled.masuk
                    ? "border-emerald-500 bg-emerald-500/10 text-primary"
                    : "border-border bg-transparent text-primary hover:bg-muted")
                }
                onClick={() => setEnabled((e) => ({ ...e, masuk: !e.masuk }))}
                disabled={mode !== "arusKas"}
              >
                Pemasukan
              </button>
              <button
                type="button"
                className={
                  "h-8 rounded-[999px] border px-3 text-xs font-semibold " +
                  (enabled.keluar
                    ? "border-destructive bg-destructive/10 text-primary"
                    : "border-border bg-transparent text-primary hover:bg-muted")
                }
                onClick={() => setEnabled((e) => ({ ...e, keluar: !e.keluar }))}
                disabled={mode !== "arusKas"}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                className={
                  "h-8 rounded-[999px] border px-3 text-xs font-semibold " +
                  (enabled.saldo
                    ? "border-accent bg-accent/10 text-primary"
                    : "border-border bg-transparent text-primary hover:bg-muted")
                }
                onClick={() => setEnabled((e) => ({ ...e, saldo: !e.saldo }))}
                disabled={mode !== "saldo"}
              >
                Saldo
              </button>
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
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--border)" }}
                  minTickGap={24}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                  domain={domain}
                  tickFormatter={formatRpAxis}
                  width={96}
                />
                <Tooltip
                  cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "4 4", strokeWidth: 1 }}
                  content={<ChartTooltip />}
                  isAnimationActive={false}
                />
                {mode === "saldo" && domain[0] < 0 && domain[1] > 0 ? (
                  <ReferenceLine y={0} stroke="var(--border)" strokeDasharray="4 4" />
                ) : null}

                {mode === "arusKas" && enabled.masuk ? (
                  <Bar
                    dataKey="masuk"
                    name="Pemasukan"
                    fill="var(--color-emerald-500, #10B981)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                    isAnimationActive={false}
                  />
                ) : null}
                {mode === "arusKas" && enabled.keluar ? (
                  <Bar
                    dataKey="keluar"
                    name="Pengeluaran"
                    fill="var(--destructive)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={40}
                    isAnimationActive={false}
                  />
                ) : null}
                {mode === "saldo" && enabled.saldo ? (
                  <Area
                    type="monotone"
                    dataKey="saldo"
                    name="Saldo"
                    stroke="var(--accent)"
                    strokeWidth={2}
                    fill="url(#saldoFill)"
                    dot={showDots ? { r: 4, fill: "var(--accent)", stroke: "var(--color-base)", strokeWidth: 2 } : false}
                    activeDot={{ r: 5, fill: "var(--accent)", stroke: "var(--color-base)", strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                ) : null}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
