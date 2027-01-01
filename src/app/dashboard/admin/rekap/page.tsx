'use client';

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { KaskelasCard, KaskelasPageHeader, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { StatusMatrix } from "@/components/app/kaskelas/StatusMatrix";

export default function AdminRekapPage() {
  return (
    <AuthGate>
      <RekapInner />
    </AuthGate>
  );
}

function RekapInner() {
  const { data, loading, error } = useKaskelas();
  const [query, setQuery] = React.useState("");
  const [sortBy, setSortBy] = React.useState<"tunggakan" | "nama">("tunggakan");

  const modePeriode = data?.settings.mode_periode ?? "harian";

  return (
    <div className="space-y-5">
      <KaskelasPageHeader
        eyebrow="Monitoring"
        title="Rekap & Tunggakan"
        subtitle={data ? `${modePeriode === "mingguan" ? "Minggu berjalan" : "Hari kas berjalan"}: ${data.workingDays} ${modePeriode === "mingguan" ? "minggu" : "hari kerja"}` : undefined}
      />

      {error ? (
        <div className="rounded-[10px] border border-destructive/20 bg-destructive/5 p-4 text-sm font-semibold text-destructive">
          Gagal memuat data rekap: {error}
        </div>
      ) : null}

      <KaskelasCard>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="cipher-title text-base font-bold text-primary">Rekap Pembayaran Siswa</h2>
            <p className="cipher-sub mt-0.5 text-xs text-muted-foreground">Matriks status dan ringkasan tunggakan dalam satu tabel.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari siswa / NIM"
              aria-label="Cari siswa"
              className="cipher-input h-9 w-48 rounded-[6px] border border-border bg-white px-3 text-xs text-primary"
            />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as "tunggakan" | "nama")}
              aria-label="Urutkan rekap"
              className="cipher-input h-9 rounded-[6px] border border-border bg-white px-3 text-xs font-semibold text-primary"
            >
              <option value="tunggakan">Tunggakan terbanyak</option>
              <option value="nama">Nama A–Z</option>
            </select>
          </div>
        </div>

        {loading && !data ? (
          <p className="text-sm text-muted-foreground">Memuat…</p>
        ) : data ? (
          <StatusMatrix snapshot={data} query={query} sortBy={sortBy} />
        ) : null}
      </KaskelasCard>
    </div>
  );
}
