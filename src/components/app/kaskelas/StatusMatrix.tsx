"use client";

import * as React from "react";
import { formatShortDate, type KaskelasSnapshot, type RecapItem, type StatusMatrixRow } from "@/lib/kaskelas-logic";
import { KaskelasStatusPill, formatRupiahBulat } from "@/components/app/kaskelas/KaskelasUI";

type Mode = "harian" | "mingguan";

export function StatusMatrix({
  snapshot,
  query = "",
  sortBy = "tunggakan",
}: {
  snapshot: KaskelasSnapshot;
  query?: string;
  sortBy?: "tunggakan" | "nama";
}) {
  const [mode, setMode] = React.useState<Mode>("mingguan");
  const [selected, setSelected] = React.useState<{ student: string; date: string; status: string } | null>(null);

  const columns = mode === "harian" ? snapshot.dailyMatrix.dates : snapshot.statusMatrix.weeks;
  const allRows = mode === "harian" ? snapshot.dailyMatrix.rows : snapshot.statusMatrix.rows;
  const recapById = React.useMemo(() => new Map(snapshot.recap.map((r) => [r.studentId, r])), [snapshot.recap]);

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q ? allRows.filter((r) => r.nama.toLowerCase().includes(q) || r.nis.toLowerCase().includes(q)) : [...allRows];
    list = [...list].sort((a, b) => {
      if (sortBy === "nama") return a.nama.localeCompare(b.nama, "id");
      const ra = recapById.get(a.studentId);
      const rb = recapById.get(b.studentId);
      const da = (rb?.outstandingAmount ?? 0) - (ra?.outstandingAmount ?? 0);
      return da !== 0 ? da : a.nama.localeCompare(b.nama, "id");
    });
    return list;
  }, [allRows, query, sortBy, recapById]);

  const unit = mode === "mingguan" ? "Minggu" : "Hari";

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="cipher-sub text-xs text-muted-foreground">Klik sel untuk melihat rincian status siswa pada tanggal/minggu tersebut.</p>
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

      <div className="max-h-[460px] overflow-auto rounded-[6px] border border-border">
        <table className="min-w-full border-separate border-spacing-0 text-xs">
          <thead>
            <tr className="text-white">
              <th className="sticky top-0 left-0 z-30 min-w-[170px] whitespace-nowrap bg-primary px-3 py-2.5 text-left font-bold">Siswa</th>
              {columns.map((col) => (
                <th key={col} className="sticky top-0 z-20 min-w-[62px] whitespace-nowrap bg-primary px-2 py-2.5 text-center font-semibold">
                  {mode === "mingguan" ? formatShortDate(col).replace(/ \d{4}$/, "") : formatShortDate(col).slice(0, 6)}
                </th>
              ))}
              <th className="sticky top-0 z-20 min-w-[110px] whitespace-nowrap bg-primary px-3 py-2.5 text-right font-bold">Total Bayar</th>
              <th className="sticky top-0 z-20 min-w-[110px] whitespace-nowrap bg-primary px-3 py-2.5 text-right font-bold">Tunggakan</th>
              <th className="sticky top-0 z-20 min-w-[120px] whitespace-nowrap bg-primary px-3 py-2.5 text-left font-bold">Lunas s/d</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={columns.length + 4} className="px-4 py-8 text-center text-muted-foreground">Belum ada data siswa</td></tr>
            ) : (
              rows.map((row: StatusMatrixRow) => {
                const recap: RecapItem | undefined = recapById.get(row.studentId);
                const totalBayar = recap?.totalBayar ?? 0;
                const tunggakan = recap?.outstandingAmount ?? row.outstandingAmount ?? 0;
                const cover = recap?.coverSampai ?? row.coverSampai ?? null;
                return (
                  <tr key={row.studentId} className="hover:[&>td]:bg-muted/50">
                    <td className="sticky left-0 z-10 min-w-[170px] border-b border-border bg-white px-3 py-2 font-bold text-primary">
                      <div className="whitespace-nowrap">{row.nama}</div>
                      <div className="cipher-num whitespace-nowrap text-[10px] font-medium text-muted-foreground">NIM {row.nis || "-"}</div>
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
                    <td className="cipher-num whitespace-nowrap border-b border-border bg-white px-3 py-2 text-right font-bold text-primary">{formatRupiahBulat(totalBayar)}</td>
                    <td className={`cipher-num whitespace-nowrap border-b border-border bg-white px-3 py-2 text-right font-bold ${tunggakan > 0 ? "text-destructive" : "text-emerald-600"}`}>{formatRupiahBulat(tunggakan)}</td>
                    <td className="whitespace-nowrap border-b border-border bg-white px-3 py-2 text-muted-foreground">{cover ? formatShortDate(cover) : "-"}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-[4px] bg-emerald-500" /> Lunas</span>
        <span className="inline-flex items-center gap-1.5"><span className="inline-block size-3 rounded-[4px] bg-destructive/60" /> Belum bayar</span>
        <span className="text-muted-foreground">Ringkasan: {unit.toLowerCase()} berjalan mengikuti mode tampilan.</span>
        {selected ? (
          <span className="ml-auto inline-flex items-center gap-2 border-l border-border pl-4 font-bold text-primary">
            {selected.student} · {selected.date}
            <KaskelasStatusPill text={selected.status} tone={selected.status === "Lunas" ? "emerald" : "rose"} />
          </span>
        ) : null}
      </div>
    </div>
  );
}
