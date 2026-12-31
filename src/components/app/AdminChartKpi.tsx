"use client";

import * as React from "react";

import type { Transaction } from "@/lib/app-types";

function toDateKey(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // local date key
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function AdminChartKpi({ transactions }: { transactions: Transaction[] }) {
  const data = React.useMemo(() => {
    const map = new Map<string, { masuk: number; keluar: number }>();
    for (const t of transactions) {
      const key = toDateKey(t.tanggalISO);
      if (!key) continue;
      if (!map.has(key)) map.set(key, { masuk: 0, keluar: 0 });
      const cur = map.get(key)!;
      if (t.tipe === "masuk") cur.masuk += t.nominal;
      if (t.tipe === "keluar") cur.keluar += t.nominal;
    }

    const sortedKeys = [...map.keys()].sort();
    const points = sortedKeys.map((k) => {
      const v = map.get(k)!;
      return { key: k, masuk: v.masuk, keluar: v.keluar };
    });

    // cap points for readability
    const cap = 14;
    const step = points.length > cap ? Math.ceil(points.length / cap) : 1;
    const capped = points.filter((_p, idx) => idx % step === 0);

    const saldoSeries = capped.reduce(
      (acc, p) => {
        const prev = acc.length ? acc[acc.length - 1].saldo : 0;
        const nextSaldo = prev + p.masuk - p.keluar;
        acc.push({ key: p.key, saldo: nextSaldo, masuk: p.masuk, keluar: p.keluar });
        return acc;
      },
      [] as Array<{ key: string; saldo: number; masuk: number; keluar: number }>
    );

    return { points: saldoSeries };
  }, [transactions]);

  const w = 720;
  const h = 220;
  const padL = 40;
  const padR = 16;
  const padT = 14;
  const padB = 30;

  const points = data.points;

  const saldoVals = points.map((p) => p.saldo);
  const maxAbs = Math.max(1, ...saldoVals.map((v) => Math.abs(v)));

  const x = (i: number) => {
    if (points.length <= 1) return padL;
    const span = w - padL - padR;
    return padL + (span * i) / (points.length - 1);
  };
  const ySaldo = (saldo: number) => {
    const usable = h - padT - padB;
    const mid = padT + usable / 2;
    // map saldo to +/- maxAbs around mid
    return mid - (saldo / maxAbs) * (usable / 2);
  };

  const lineD = points
    .map((p, i) => {
      const xi = x(i);
      const yi = ySaldo(p.saldo);
      return `${i === 0 ? "M" : "L"} ${xi.toFixed(2)} ${yi.toFixed(2)}`;
    })
    .join(" ");

  const barW = points.length <= 1 ? 40 : Math.max(10, (w - padL - padR) / points.length - 6);

  return (
    <div className="w-full">
      <div className="cipher-th mb-3">Tren saldo & pemasukan/pengeluaran</div>
      <div className="rounded-2xl border bg-white p-3">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label="Grafik admin">
          {/* grid + zero line */}
          {[-1, 0, 1].map((t, i) => {
            const y = t === 0 ? ySaldo(0) : padT + (h - padT - padB) * (t === -1 ? 0.1 : 0.9);
            return <line key={i} x1={padL} x2={w - padR} y1={y} y2={y} stroke="#E8E8F0" strokeWidth={1} />;
          })}

          {/* custom bars (inline) */}
          {(() => {
            const maxBar = Math.max(1, ...points.flatMap((pp) => [pp.masuk, pp.keluar]));
            return points.map((p, i) => {
              const xi = x(i);
              const yMid = ySaldo(0);
              const masukH = (p.masuk / maxBar) * 70;
              const keluarH = (p.keluar / maxBar) * 70;

              return (
                <g key={p.key}>
                  {/* masuk up */}
                  <rect
                    x={xi - barW / 2}
                    y={yMid - masukH}
                    width={barW * 0.45}
                    height={masukH}
                    fill="#FFAA01"
                    opacity={0.85}
                    rx={4}
                  />
                  {/* keluar down */}
                  <rect
                    x={xi - barW / 2 + barW * 0.55}
                    y={yMid}
                    width={barW * 0.45}
                    height={keluarH}
                    fill="#FF0020"
                    opacity={0.55}
                    rx={4}
                  />
                </g>
              );
            });
          })()}

          {/* saldo line */}
          <path d={lineD} fill="none" stroke="#0F1432" strokeWidth={2} />
          {points.map((p, i) => (
            <circle key={p.key} cx={x(i)} cy={ySaldo(p.saldo)} r={3.5} fill="#0F1432" />
          ))}

          {/* x labels (sparse) */}
          {points.map((p, i) => {
            if (i !== 0 && i !== points.length - 1 && points.length > 10 && i % 2 !== 0) return null;
            return (
              <text key={p.key} x={x(i)} y={h - 12} fontSize={10} textAnchor="middle" fill="#6B6B7F">
                {p.key.slice(5)}
              </text>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
