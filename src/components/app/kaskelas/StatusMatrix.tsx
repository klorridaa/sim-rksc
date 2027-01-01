"use client";

import * as React from "react";
import { formatShortDate, type KaskelasSnapshot, type StatusMatrixRow } from "@/lib/kaskelas-logic";
import { KaskelasCard, KaskelasStatusPill, formatRupiahBulat } from "@/components/app/kaskelas/KaskelasUI";

type Mode = "harian" | "mingguan";

export function StatusMatrix({ snapshot }: { snapshot: KaskelasSnapshot }) {
  const [mode, setMode] = React.useState<Mode>("mingguan");
  const [query, setQuery] = React.useState("");
  const [selected, setSelected] = React.useState<{ student: string; date: string; status: string } | null>(null);

  const columns = mode === "harian" ? snapshot.dailyMatrix.dates : snapshot.statusMatrix.weeks;
  const allRows = mode === "harian" ? snapshot.dailyMatrix.rows : snapshot.statusMatrix.rows;
  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? allRows.filter((r) => r.nama.toLowerCase().includes(q) || r.nis.toLowerCase().includes(q)) : allRows;
  }, [allRows, query]);

  return (
    <KaskelasCard>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="cipher-title text-base font-bold text-primary">Matriks Status Pembayaran per Tanggal</h2>
          <p className="cipher-sub mt-0.5 text-xs text-muted-foreground">Klik sel untuk melihat rincian status siswa pada tanggal/minggu tersebut.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari siswa / no absen"
            aria-label="Cari siswa"
            className="cipher-input h-9 w-44 rounded-[6px] border border-border bg-white px-3 text-xs text-primary placeholder:text-muted-foreground"
          />
          <div className="inline-flex rounded-[6px] border border-border bg-muted p-0.5">
            {(["mingguan", "harian"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setSelected(null); }}
                className={`rounded-[4px] px-3 py-1.5 text-xs font-bold capitalize ${mode === m ? "bg-primary text-white" : "text-muted-foreground"}`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-h-[460px] overflow-auto rounded-[6px] border border-border">
        <table className="min-w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr className="text-white">
              <th className="sticky top-0 left-0 z-30 min-w-[170px] bg-primary px-3 py-2.5 text-left font-bold">Siswa</th>
              {columns.map((col) => (
                <th key={col} className="sticky top-0 z-20 min-w-[62px] bg-primary px-2 py-2.5 text-center font-semibold">
                  {mode === "mingguan" ? formatShortDate(col).replace(/ \d{4}$/, "") : formatShortDate(col).slice(0, 6)}
                </th>
              ))}
              <th className="sticky top-0 z-20 min-w-[100px] bg-primary px-3 py-2.5 text-right font-bold">Tunggakan</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={columns.length + 2} className="px-4 py-8 text-center text-muted-foreground">Belum ada data siswa</td></tr>
            ) : (
              rows.map((row: StatusMatrixRow) => (
                <tr key={row.studentId} className="hover:[&>td]:bg-muted/50">
                  <td className="sticky left-0 z-10 border-b border-border bg-white px-3 py-2 font-bold text-primary">
                    <div className="truncate">{row.nama}</div>
                    <div className="cipher-num text-[10px] font-medium text-muted-foreground">No. {row.nis || "-"}</div>
                  </td>
                  {row.cells.map((cell) => (
                    <td key={cell.date} className="border-b border-border bg-white px-1 py-2 text-center">
                      <button
                        type="button"
                        aria-label={`${row.nama}, ${formatShortDate(cell.date)}: ${cell.status === "lunas" ? "lunas" : "belum bayar"}`}
                        onClick={() => setSelected({
                          student: row.nama,
                          date: mode === "mingguan" ? `Minggu ${formatShortDate(cell.date)}` : formatShortDate(cell.date),
                          status: cell.status === "lunas" ? "Lunas" : "Belum bayar",
                        })}
                        className={`h-6 w-6 rounded-[4px] text-[10px] font-bold transition-transform hover:scale-110 ${cell.status === "lunas" ? "bg-emerald-500 text-white" : "bg-destructive/12 text-destructive"}`}
                      >
                        {cell.status === "lunas" ? "✓" : "×"}
                      </button>
                    </td>
                  ))}
                  <td className="border-b border-border bg-white px-3 py-2 text-right font-bold text-destructive">{formatRupiahBulat(row.outstandingAmount)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-[4px] bg-emerald-500" /> Lunas</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-[4px] bg-destructive/60" /> Belum bayar</span>
        {selected ? (
          <span className="ml-auto inline-flex items-center gap-2 border-l border-border pl-4 font-bold text-primary">
            {selected.student} · {selected.date}
            <KaskelasStatusPill text={selected.status} tone={selected.status === "Lunas" ? "emerald" : "rose"} />
          </span>
        ) : null}
      </div>
    </KaskelasCard>
  );
}
