"use client";

import * as React from "react";
import Link from "next/link";

import type { RecapItem } from "@/lib/kaskelas-logic";
import { KaskelasCard, KaskelasStatusPill, formatRupiahBulat } from "@/components/app/kaskelas/KaskelasUI";

export function StatusMonitorBoard({
  recap,
  periodConfigured = true,
  limit = 4,
  showLink = true,
}: {
  recap: RecapItem[];
  modePeriode?: "harian" | "mingguan";
  periodConfigured?: boolean;
  limit?: number;
  showLink?: boolean;
}) {
  const sorted = React.useMemo(
    () =>
      [...recap].sort((a, b) => {
        const due = b.outstandingAmount - a.outstandingAmount;
        return due !== 0 ? due : a.nama.localeCompare(b.nama, "id");
      }),
    [recap]
  );
  const shown = sorted.slice(0, limit);
  const lunas = recap.filter((r) => r.status === "up_to_date" || r.status === "bayar_di_muka").length;
  const belum = recap.filter((r) => r.status === "belum_bayar" || r.status === "menunggak").length;

  return (
    <KaskelasCard>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="cipher-title text-base font-bold text-primary">Monitor Status Siswa</h2>
          <p className="cipher-sub mt-0.5 text-xs text-muted-foreground">Ringkasan status pembayaran siswa.</p>
        </div>
        {periodConfigured ? (
          <div className="flex items-center gap-2">
            <KaskelasStatusPill text={`Lunas ${lunas}`} tone="emerald" />
            <KaskelasStatusPill text={`Belum ${belum}`} tone="rose" />
          </div>
        ) : (
          <KaskelasStatusPill text="Periode belum diatur" tone="slate" />
        )}
      </div>
      {!periodConfigured ? (
        <div className="mb-4 rounded-[8px] border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Tanggal mulai kas belum diatur. Status lunas/tunggakan belum dihitung. Atur di <Link href="/dashboard/admin/pengaturan" className="font-semibold underline">Pengaturan</Link>.
        </div>
      ) : null}

      {sorted.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada data siswa untuk ditampilkan.</p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {shown.map((item) => (
            <div key={item.studentId} className="rounded-[8px] border border-border bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-bold text-primary">{item.nama}</p>
                <KaskelasStatusPill text={item.badgeText} tone={item.badgeTone} />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>Tunggakan</span>
                <span className={`font-bold ${item.outstandingAmount > 0 ? "text-destructive" : "text-emerald-600"}`}>
                  {formatRupiahBulat(item.outstandingAmount)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
        <p className="text-xs text-muted-foreground">Menampilkan {Math.min(shown.length, sorted.length)} dari {sorted.length} siswa</p>
        {showLink ? (
          <Link
            href="/dashboard/admin/rekap"
            className="inline-flex h-9 items-center rounded-[6px] border border-border bg-white px-3 text-xs font-bold text-primary hover:bg-muted"
          >
            Lihat Rekap Lengkap
          </Link>
        ) : null}
      </div>
    </KaskelasCard>
  );
}
