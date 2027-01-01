"use client";

import * as React from "react";

import type { RecapItem } from "@/lib/kaskelas-logic";
import { KaskelasCard, KaskelasStatusPill, formatRupiahBulat } from "@/components/app/kaskelas/KaskelasUI";

export function StatusMonitorBoard({ recap, modePeriode = "harian" }: { recap: RecapItem[]; modePeriode?: "harian" | "mingguan" }) {
  const sorted = React.useMemo(() => [...recap].sort((a, b) => a.nama.localeCompare(b.nama, "id")), [recap]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const selected = sorted.find((r) => r.studentId === selectedId) ?? null;

  return (
    <KaskelasCard>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="cipher-title text-base font-bold text-primary">Monitor Status Siswa</h2>
          <p className="cipher-sub mt-0.5 text-xs text-muted-foreground">Pilih status siswa untuk melihat rincian tanggal lunas/tunggakan.</p>
        </div>
        <span className="cipher-num text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Realtime</span>
      </div>

      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada data siswa untuk ditampilkan.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {sorted.map((item) => {
            const active = item.studentId === selectedId;
            return (
              <button
                key={item.studentId}
                type="button"
                onClick={() => setSelectedId(item.studentId)}
                className={`cipher-card p-3.5 text-left transition-colors ${active ? "border-accent ring-1 ring-accent/40" : "hover:border-primary/30"}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-primary">{item.nama}</p>
                  <KaskelasStatusPill text={item.badgeText} tone={item.badgeTone} />
                </div>
                <div className="mt-3 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{item.dateLabel}</span>
                  <span className="font-bold text-primary">{item.dateValue}</span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div className={`h-full ${item.badgeTone === "rose" ? "bg-destructive" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, Math.max(0, item.progress))}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Tunggakan</span>
                  <span className={`font-bold ${item.outstandingAmount > 0 ? "text-destructive" : "text-emerald-600"}`}>
                    {formatRupiahBulat(item.outstandingAmount)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 rounded-[12px] border border-border bg-muted/60 p-4 text-sm">
        {selected ? (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Siswa</p>
                <p className="text-lg font-bold text-primary">{selected.nama}</p>
              </div>
              <KaskelasStatusPill text={selected.badgeText} tone={selected.badgeTone} />
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              <div className="flex justify-between gap-2 sm:block">
                <span className="text-xs text-muted-foreground">{selected.dateLabel}</span>
                <p className="font-bold text-primary">{selected.dateValue}</p>
              </div>
              <div className="flex justify-between gap-2 sm:block">
                <span className="text-xs text-muted-foreground">{modePeriode === "mingguan" ? "Minggu terbayar / tertunggak" : "Hari terbayar / tertunggak"}</span>
                <p className="font-bold text-primary">{selected.paidDays} / {selected.outstandingDays}</p>
              </div>
              <div className="flex justify-between gap-2 sm:block">
                <span className="text-xs text-muted-foreground">Tunggakan</span>
                <p className={`font-bold ${selected.outstandingAmount > 0 ? "text-destructive" : "text-emerald-600"}`}>
                  {formatRupiahBulat(selected.outstandingAmount)}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">{selected.detailDescription}</p>
          </div>
        ) : (
          <p className="text-muted-foreground">Pilih status siswa untuk menampilkan rincian tanggal.</p>
        )}
      </div>
    </KaskelasCard>
  );
}
