"use client";

import * as React from "react";
import type { Transaction } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";

import {
  createChart,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
  type UTCTimestamp,
  LineSeries,
  AreaSeries,
  LineStyle,
} from "lightweight-charts";

type DateRange = { from: string; to: string };

type ToggleMode = "saldo" | "arusKas";

type EnabledSeries = { masuk: boolean; keluar: boolean; saldo: boolean };

type AggPoint = {
  time: UTCTimestamp;
  key: string; // YYYY-MM-DD local
  masuk: number;
  keluar: number;
  saldo: number; // running balance
};

const JAKARTA_TZ = "Asia/Jakarta";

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

function dateKeyToJakartaMidnightMs(key: string) {
  const [y, m, d] = key.split("-").map((x) => Number(x));
  if (!y || !m || !d) return null;
  // WIB fixed UTC+7, no DST.
  const ms = Date.UTC(y, m - 1, d, 0, 0, 0) - 7 * 60 * 60 * 1000;
  return Number.isFinite(ms) ? ms : null;
}

function msToUtcTimestamp(ms: number) {
  return Math.floor(ms / 1000) as UTCTimestamp;
}

function formatLocalDate(key: string) {
  const ms = dateKeyToJakartaMidnightMs(key);
  if (ms === null) return key;
  return new Date(ms).toLocaleDateString("id-ID", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

function jakartaDateKey(dt: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dt);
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

  const now = new Date();
  const to = jakartaDateKey(now);

  if (kind === "7H" || kind === "30H" || kind === "90H") {
    const days = kind === "7H" ? 7 : kind === "30H" ? 30 : 90;
    return { from: addCalendarDays(to, -(days - 1)), to };
  }

  // 1T
  return { from: addCalendarYears(to, -1), to };
}

function rangeIsSemua(range: DateRange) {
  return !range.from && !range.to;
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

    const reduced = sortedKeys.reduce(
      (
        acc: { running: number; out: AggPoint[] },
        key: string,
      ): { running: number; out: AggPoint[] } => {
        const v = map.get(key)!;
        const ms = dateKeyToJakartaMidnightMs(key);
        if (ms === null) return acc;

        const saldo = acc.running + v.masuk - v.keluar;
        const nextPoint = {
          key,
          masuk: v.masuk,
          keluar: v.keluar,
          saldo,
          time: msToUtcTimestamp(ms),
        } satisfies AggPoint;

        return { running: saldo, out: acc.out.concat([nextPoint]) };
      },
      { running: 0, out: [] as AggPoint[] },
    );

    return reduced.out;
  }, [transactions]);

  const timeToPoint = React.useMemo(() => {
    const m = new Map<UTCTimestamp, AggPoint>();
    for (const p of points) m.set(p.time, p);
    return m;
  }, [points]);

  const [tooltip, setTooltip] = React.useState<{
    show: boolean;
    x: number;
    y: number;
    point?: AggPoint;
  }>({ show: false, x: 0, y: 0 });

  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const tooltipRef = React.useRef<HTMLDivElement | null>(null);

  const chartRef = React.useRef<IChartApi | null>(null);
  const seriesMasukRef = React.useRef<ISeriesApi<"Line"> | null>(null);
  const seriesKeluarRef = React.useRef<ISeriesApi<"Line"> | null>(null);
  const seriesSaldoRef = React.useRef<ISeriesApi<"Area"> | null>(null);

  const [containerSize, setContainerSize] = React.useState<{ w: number; h: number }>({ w: 0, h: 0 });

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (!cr) return;
      setContainerSize({ w: Math.floor(cr.width), h: Math.floor(cr.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    if (!containerRef.current) return;
    if (!points.length) return;
    if (chartRef.current) return;

    const chart = createChart(containerRef.current, {
      autoSize: true,
      layout: { background: { color: "#FFFFFF" }, textColor: "#6B6B6B" },
      grid: {
        vertLines: { visible: true, color: "#E8E8EC" },
        horzLines: { visible: true, color: "#E8E8EC" },
      },
      crosshair: { mode: CrosshairMode.Magnet },
      timeScale: { rightOffset: 0, fixLeftEdge: true },
      rightPriceScale: { borderVisible: false },
      leftPriceScale: { visible: false },
      handleScroll: { pressedMouseMove: false, mouseWheel: true },
      handleScale: { axisPressedMouseMove: false, mouseWheel: true, pinch: true },
    });

    chartRef.current = chart;

    const sMasuk = chart.addSeries(LineSeries, {
      color: "#10B981",
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      visible: false,
    });

    const sKeluar = chart.addSeries(LineSeries, {
      color: "#FF0020",
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      visible: false,
    });

    const sSaldo = chart.addSeries(AreaSeries, {
      topColor: "rgba(255, 170, 1, 0.18)",
      bottomColor: "rgba(255, 170, 1, 0.03)",
      lineColor: "#FFAA01",
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      relativeGradient: true,
      visible: true,
    });

    seriesMasukRef.current = sMasuk;
    seriesKeluarRef.current = sKeluar;
    seriesSaldoRef.current = sSaldo;

    return () => {
      // cleanup is done in remove effect below
    };
  }, [points.length]);

  React.useEffect(() => {
    const chart = chartRef.current;
    const sMasuk = seriesMasukRef.current;
    const sKeluar = seriesKeluarRef.current;
    const sSaldo = seriesSaldoRef.current;

    if (!chart || !sMasuk || !sKeluar || !sSaldo) return;

    const masukData = points.map((p) => ({ time: p.time, value: p.masuk }));
    const keluarData = points.map((p) => ({ time: p.time, value: p.keluar }));
    const saldoData = points.map((p) => ({ time: p.time, value: p.saldo }));

    sMasuk.setData(masukData as Array<{ time: UTCTimestamp; value: number }>);
    sKeluar.setData(keluarData as Array<{ time: UTCTimestamp; value: number }>);
    sSaldo.setData(saldoData as Array<{ time: UTCTimestamp; value: number }>);

    sMasuk.applyOptions({ visible: enabled.masuk });
    sKeluar.applyOptions({ visible: enabled.keluar });
    sSaldo.applyOptions({ visible: enabled.saldo });

    if (points.length === 1) {
      chart.timeScale().fitContent();
    } else {
      chart.timeScale().fitContent();
    }
  }, [points, enabled]);

  React.useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    function onMove(param: unknown) {
      const p = param as { point?: { x: number; y: number } | null; time?: UTCTimestamp | string | null };
      if (!p || !p.point || p.point === null || !p.time) {
        setTooltip((t) => (t.show ? { ...t, show: false } : t));
        return;
      }

      const t = p.time as UTCTimestamp;
      const found = timeToPoint.get(t);
      if (!found) {
        setTooltip((prev) => (prev.show ? { ...prev, show: false, point: undefined } : prev));
        return;
      }

      const { x, y } = p.point;
      setTooltip({ show: true, x, y, point: found });
    }

    chart.subscribeCrosshairMove(onMove as never);
    return () => {
      chart.unsubscribeCrosshairMove(onMove as never);
    };
  }, [timeToPoint]);

  React.useEffect(() => {
    if (!points.length) {
      chartRef.current?.remove();
      chartRef.current = null;
      seriesMasukRef.current = null;
      seriesKeluarRef.current = null;
      seriesSaldoRef.current = null;
      return;
    }

    return () => {
      chartRef.current?.remove();
      chartRef.current = null;
      seriesMasukRef.current = null;
      seriesKeluarRef.current = null;
      seriesSaldoRef.current = null;
    };
  }, [points.length]);

  const quickActive = React.useMemo(() => {
    if (rangeIsSemua(range)) return "semua";

    const today = jakartaDateKey(new Date());
    const from = range.from;
    const to = range.to;

    if (!from || !to) return "";
    if (to !== today) return "";

    if (from === addCalendarDays(today, -6)) return "7H";
    if (from === addCalendarDays(today, -29)) return "30H";
    if (from === addCalendarDays(today, -89)) return "90H";
    if (from === addCalendarYears(today, -1)) return "1T";

    return "";
  }, [range]);

  const tooltipStyle: React.CSSProperties = React.useMemo(() => {
    if (!tooltip.show) return { display: "none" };

    const pad = 8;
    const tw = 230;


    const left = Math.max(pad, Math.min(tooltip.x, containerSize.w - pad));
    const top = Math.max(pad, Math.min(tooltip.y, containerSize.h - pad));

    return {
      transform: "translate(-50%, -100%)",
      left,
      top,
      width: tw,
      display: "block",
    };
  }, [tooltip, containerSize]);

  return (
    <div className="w-full">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="cipher-th">Tren saldo & pemasukan/pengeluaran</div>
          <div className="mt-1 text-xs text-[#6B6B6B]">Crosshair + tooltip, sinkron Dari–Sampai</div>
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
                      ? "border-[#FFAA01] bg-[#FFAA01]/10 text-[#0F1432]"
                      : "border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]")
                  }
                  onClick={() => onRangeChange(computeQuickRange(k))}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6B6B6B]">Mode</div>
            <div className="flex gap-2">
              <button
                type="button"
                className={
                  "h-9 rounded-[999px] border px-3 text-xs font-semibold " +
                  (mode === "saldo" ? "border-[#FFAA01] bg-[#FFAA01]/10" : "border-[#E8E8EC] bg-transparent hover:bg-[#FAFAFA]")
                }
                onClick={() => setModeAndDefaults("saldo")}
              >
                Saldo (Area)
              </button>
              <button
                type="button"
                className={
                  "h-9 rounded-[999px] border px-3 text-xs font-semibold " +
                  (mode === "arusKas" ? "border-[#FFAA01] bg-[#FFAA01]/10" : "border-[#E8E8EC] bg-transparent hover:bg-[#FAFAFA]")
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
        <div className="mt-3 flex h-[260px] items-center justify-center rounded-[12px] border border-dashed border-[#E8E8EC] bg-white">
          <div className="text-center">
            <div className="cipher-num text-sm font-bold text-[#0F1432]">Belum ada data</div>
            <div className="mt-1 text-xs text-[#6B6B6B]">Tidak ada transaksi pada rentang tanggal ini.</div>
          </div>
        </div>
      ) : (
        <div className="mt-3 rounded-[12px] border border-[#E8E8EC] bg-white p-3">
          <div className="relative h-[260px] md:h-[280px]">
            <div className="absolute left-3 top-3 z-10 flex flex-wrap gap-2">
              <button
                type="button"
                className={
                  "h-8 rounded-[999px] border px-3 text-xs font-semibold " +
                  (enabled.masuk
                    ? "border-[#10B981] bg-[#10B981]/10 text-[#0F1432]"
                    : "border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]")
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
                    ? "border-[#FF0020] bg-[#FF0020]/10 text-[#0F1432]"
                    : "border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]")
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
                    ? "border-[#FFAA01] bg-[#FFAA01]/10 text-[#0F1432]"
                    : "border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]")
                }
                onClick={() => setEnabled((e) => ({ ...e, saldo: !e.saldo }))}
                disabled={mode !== "saldo"}
              >
                Saldo
              </button>
            </div>

            <div ref={containerRef} className="h-full w-full" />

            <div
              ref={tooltipRef}
              className="pointer-events-none absolute z-20 rounded-[8px] border border-[#E8E8EC] bg-white px-3 py-2 shadow"
              style={{ ...tooltipStyle, fontFamily: "var(--font-mono)", fontVariantNumeric: "tabular-nums" }}
            >
              {tooltip.point ? (
                <div className="text-[11px] text-[#6B6B6B]">{formatLocalDate(tooltip.point.key)}</div>
              ) : null}

              <div className="mt-1 space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold text-[#6B6B6B]">Pemasukan</span>
                  <span className="cipher-num text-[12px] font-bold text-[#10B981]">
                    {tooltip.point ? formatRupiah(tooltip.point.masuk) : "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold text-[#6B6B6B]">Pengeluaran</span>
                  <span className="cipher-num text-[12px] font-bold text-[#FF0020]">
                    {tooltip.point ? formatRupiah(tooltip.point.keluar) : "-"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold text-[#6B6B6B]">Saldo</span>
                  <span className="cipher-num text-[12px] font-bold text-[#FFAA01]">
                    {tooltip.point ? formatRupiah(tooltip.point.saldo) : "-"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
