import * as React from "react";
import type { Transaction } from "@/lib/app-types";

export type DateRange = { from: string; to: string };
export type ToggleMode = "saldo" | "arusKas";
export type EnabledSeries = { masuk: boolean; keluar: boolean; saldo: boolean };
export type AggPoint = { key: string; label: string; masuk: number; keluar: number; saldo: number };

const JAKARTA_TZ = "Asia/Jakarta";

export function toDateKey(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: JAKARTA_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
function jakartaDateKey(dt: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: JAKARTA_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(dt);
}
export function formatLocalDate(key: string) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  if (!y || !m || !d) return key;
  const ms = Date.UTC(y, m - 1, d, 0, 0, 0) - 7 * 60 * 60 * 1000;
  return new Date(ms).toLocaleDateString("id-ID", { timeZone: JAKARTA_TZ, year: "numeric", month: "short", day: "2-digit" });
}
export function formatShortDate(key: string) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  if (!y || !m || !d) return key;
  const ms = Date.UTC(y, m - 1, d, 0, 0, 0) - 7 * 60 * 60 * 1000;
  return new Date(ms).toLocaleDateString("id-ID", { timeZone: JAKARTA_TZ, day: "2-digit", month: "short" });
}
export function addCalendarDays(key: string, deltaDays: number) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 0, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}
export function addCalendarYears(key: string, deltaYears: number) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  const dt = new Date(Date.UTC(y + deltaYears, m - 1, d, 0, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}
export function computeQuickRange(kind: "7H" | "30H" | "90H" | "1T" | "semua"): DateRange {
  if (kind === "semua") return { from: "", to: "" };
  const to = jakartaDateKey(new Date());
  if (kind === "7H" || kind === "30H" || kind === "90H") {
    const days = kind === "7H" ? 7 : kind === "30H" ? 30 : 90;
    return { from: addCalendarDays(to, -(days - 1)), to };
  }
  return { from: addCalendarYears(to, -1), to };
}
export function rangeIsSemua(range: DateRange) { return !range.from && !range.to; }
export function formatRp(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Math.round(value));
}
export function formatRpAxis(value: number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Math.round(value));
}
function niceMax(value: number) {
  if (value <= 0) return 1000;
  const pow = Math.pow(10, Math.floor(Math.log10(value)));
  const n = value / pow;
  let niceN = 1;
  if (n <= 1) niceN = 1; else if (n <= 2) niceN = 2; else if (n <= 2.5) niceN = 2.5; else if (n <= 5) niceN = 5; else niceN = 10;
  return niceN * pow;
}
export function buildDomain(points: AggPoint[], mode: ToggleMode, enabled: EnabledSeries): [number, number] {
  const values: number[] = [];
  for (const p of points) {
    if (mode === "saldo") { if (enabled.saldo) values.push(p.saldo); }
    else { if (enabled.masuk) values.push(p.masuk); if (enabled.keluar) values.push(p.keluar); }
  }
  if (values.length === 0) values.push(0);
  let min = Math.min(...values, 0);
  let max = Math.max(...values, 0);
  if (mode === "saldo" && min >= 0) min = 0;
  if (mode === "arusKas") min = 0;
  if (max === min) {
    if (max === 0) { max = 1000; min = 0; }
    else if (max > 0) { max = niceMax(max * 1.25); if (min > 0) min = 0; }
    else { min = -niceMax(Math.abs(min) * 1.25); max = 0; }
  } else {
    if (max > 0) max = niceMax(max * 1.15);
    if (min < 0) min = -niceMax(Math.abs(min) * 1.15); else min = 0;
  }
  return [Math.floor(min), Math.ceil(max)];
}

export function useCashflowData(transactions: Transaction[], range: DateRange) {
  const [mode, setMode] = React.useState<ToggleMode>("saldo");
  const [enabled, setEnabled] = React.useState<EnabledSeries>({ masuk: false, keluar: false, saldo: true });

  function setModeAndDefaults(nextMode: ToggleMode) {
    setMode(nextMode);
    if (nextMode === "saldo") setEnabled({ masuk: false, keluar: false, saldo: true });
    if (nextMode === "arusKas") setEnabled({ masuk: true, keluar: true, saldo: false });
  }

  const points = React.useMemo(() => {
    const totals = new Map<string, { masuk: number; keluar: number }>();
    for (const t of transactions) {
      const key = toDateKey(t.tanggalISO);
      if (!key) continue;
      const prev = totals.get(key) ?? { masuk: 0, keluar: 0 };
      if (t.tipe === "masuk") prev.masuk += t.nominal;
      else prev.keluar += t.nominal;
      totals.set(key, prev);
    }
    const keys = Array.from(totals.keys()).sort();
    const start = range.from || (keys[0] ?? "");
    const end = range.to || (keys[keys.length - 1] ?? "");
    if (!start || !end) return [] as AggPoint[];
    const allKeys: string[] = [];
    let cursor = start;
    for (let i = 0; i < 370 && cursor <= end; i++) { allKeys.push(cursor); cursor = addCalendarDays(cursor, 1); }
    let running = 0;
    return allKeys.map((key) => {
      const row = totals.get(key) ?? { masuk: 0, keluar: 0 };
      running += row.masuk - row.keluar;
      return { key, label: formatShortDate(key), masuk: row.masuk, keluar: row.keluar, saldo: running };
    });
  }, [range.from, range.to, transactions]);

  const [minKey, maxKey] = React.useMemo(() => {
    const keys = transactions.map((t) => toDateKey(t.tanggalISO)).filter(Boolean).sort();
    return [keys[0] ?? "", keys[keys.length - 1] ?? ""];
  }, [transactions]);

  const isAll = rangeIsSemua(range);
  const quickActive = React.useMemo<null | "7H" | "30H" | "90H" | "1T" | "semua">(() => {
    if (isAll) return "semua";
    for (const k of ["7H", "30H", "90H", "1T"] as const) {
      const r = computeQuickRange(k);
      if (r.from === range.from && r.to === range.to) return k;
    }
    return null;
  }, [isAll, range.from, range.to]);

  const yDomain = React.useMemo(() => buildDomain(points, mode, enabled), [points, mode, enabled]);
  const showDots = points.length <= 14;
  const isSinglePoint = points.length === 1;
  const yAxisWidth = React.useMemo(() => {
    const [min, max] = yDomain;
    const sample = [min, 0, max].map((v) => formatRpAxis(v));
    const maxLen = Math.max(...sample.map((s) => s.length));
    return Math.min(120, Math.max(64, maxLen * 7));
  }, [yDomain]);

  return { mode, enabled, setEnabled, setModeAndDefaults, points, minKey, maxKey, isAll, quickActive, yDomain, showDots, isSinglePoint, yAxisWidth };
}
