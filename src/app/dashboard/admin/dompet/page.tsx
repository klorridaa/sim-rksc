"use client";

import * as React from "react";
import { AuthGate } from "@/components/app/AuthGate";
import { KaskelasCard, KaskelasPageHeader, formatRupiahBulat, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { formatShortDate } from "@/lib/kaskelas-logic";

export default function AdminDompetPage() {
  return (
    <AuthGate>
      <DompetInner />
    </AuthGate>
  );
}

type RiwayatItem = {
  id: string;
  tipe: "masuk" | "keluar";
  tanggal: string;
  judul: string;
  sub: string;
  jumlah: number;
};

function DompetInner() {
  const { data, loading } = useKaskelas();
  const totalMasuk = data?.payments.reduce((s, p) => s + p.jumlah, 0) ?? 0;
  const totalPenarikan = data?.withdrawals.reduce((s, w) => s + w.jumlah, 0) ?? 0;

  const riwayat = React.useMemo<RiwayatItem[]>(() => {
    if (!data) return [];
    const masuk: RiwayatItem[] = data.payments.map((p) => ({
      id: `in-${p.id}`,
      tipe: "masuk",
      tanggal: p.tanggal_bayar,
      judul: data.students.find((s) => s.id === p.student_id)?.nama ?? "Siswa",
      sub: `${formatShortDate(p.tanggal_bayar)} · kas harian · ${p.metode}`,
      jumlah: p.jumlah,
    }));
    const keluar: RiwayatItem[] = data.withdrawals.map((w) => ({
      id: `out-${w.id}`,
      tipe: "keluar",
      tanggal: w.tanggal,
      judul: w.alasan || "Penarikan",
      sub: `${formatShortDate(w.tanggal)} · pengeluaran`,
      jumlah: w.jumlah,
    }));
    return [...masuk, ...keluar].sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || b.id.localeCompare(a.id));
  }, [data]);

  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Saldo" title="Dompet Kas" />

      <div className="grid gap-4 md:grid-cols-3">
        <KaskelasCard className="md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Dompet</p>
          <p className="cipher-num mt-3 text-4xl font-bold text-primary">{formatRupiahBulat(data?.dompet ?? 0)}</p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Semua kas siswa tersimpan di sini.</p>
        </KaskelasCard>
        <div className="space-y-4">
          <KaskelasCard>
            <p className="text-xs font-semibold text-muted-foreground">Total Kas Masuk</p>
            <p className="cipher-num mt-2 text-2xl font-bold text-emerald-600">{formatRupiahBulat(totalMasuk)}</p>
          </KaskelasCard>
          <KaskelasCard>
            <p className="text-xs font-semibold text-muted-foreground">Total Penarikan</p>
            <p className="cipher-num mt-2 text-2xl font-bold text-destructive">{formatRupiahBulat(totalPenarikan)}</p>
          </KaskelasCard>
        </div>
      </div>

      <KaskelasCard>
        <h2 className="cipher-title mb-4 text-base font-bold text-primary">Riwayat Keuangan</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">Memuat…</p>
        ) : riwayat.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada riwayat keuangan.</p>
        ) : (
          <ul className="space-y-3">
            {riwayat.map((item) => {
              const masuk = item.tipe === "masuk";
              return (
                <li key={item.id} className="flex items-center justify-between gap-3 border-b border-border pb-3 last:border-0 last:pb-0">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={`mt-1.5 size-2 shrink-0 rounded-none ${masuk ? "bg-emerald-500" : "bg-destructive"}`} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-primary">{item.judul}</p>
                      <p className="text-xs text-muted-foreground">{item.sub}</p>
                    </div>
                  </div>
                  <span className={`cipher-num shrink-0 text-sm font-bold ${masuk ? "text-emerald-600" : "text-destructive"}`}>
                    {masuk ? "+" : "-"}{formatRupiahBulat(item.jumlah)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </KaskelasCard>
    </div>
  );
}
