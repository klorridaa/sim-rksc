"use client";

import Link from "next/link";

import { AuthGate } from "@/components/app/AuthGate";
import { KaskelasCard, KaskelasPageHeader, formatRupiahBulat, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { apiGetMe } from "@/lib/api-client";
import * as React from "react";
import { formatShortDate } from "@/lib/kaskelas-logic";

export default function AdminDompetPage() {
  return (
    <AuthGate>
      <DompetInner />
    </AuthGate>
  );
}

function DompetInner() {
  const { data, loading } = useKaskelas();
  const [role, setRole] = React.useState<"member" | "admin">("member");
  React.useEffect(() => { let m=true; apiGetMe().then((r)=>{ if(m&&r.ok) setRole(r.data.role); }); return ()=>{m=false;}; }, []);
  const totalMasuk = data?.payments.reduce((s, p) => s + p.jumlah, 0) ?? 0;
  const totalPenarikan = data?.withdrawals.reduce((s, w) => s + w.jumlah, 0) ?? 0;

  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Saldo" title="Dompet Kas" subtitle="Saldo dompet tersimpan realtime di Cloud Firestore." />

      <div className="grid gap-4 md:grid-cols-3">
        <KaskelasCard className="md:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Dompet</p>
          <p className="cipher-num mt-3 text-4xl font-bold text-primary">{formatRupiahBulat(data?.dompet ?? 0)}</p>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Semua kas siswa tersimpan di sini.</p>
          {role === "admin" ? (
          <div className="mt-5 border-t border-border pt-4">
            <p className="mb-3 text-sm text-muted-foreground">Perlu membeli perlengkapan atau pengeluaran lain?</p>
            <Link
              href="/dashboard/admin/penarikan"
              className="cipher-btn inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-bold text-white hover:opacity-90"
            >
              Catat Pengeluaran
            </Link>
          </div>
          ) : null}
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
        <h2 className="cipher-title mb-4 text-base font-bold text-primary">Pembayaran Kas Terbaru</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">Memuat…</p>
        ) : !data?.payments.length ? (
          <p className="text-sm text-muted-foreground">Belum ada pembayaran kas.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-muted text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-left">Tanggal</th>
                  <th className="px-3 py-2.5 text-left">Siswa</th>
                  <th className="px-3 py-2.5 text-left">Metode</th>
                  <th className="px-3 py-2.5 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                {data.payments.slice(0, 8).map((p) => (
                  <tr key={p.id} className="border-b border-border">
                    <td className="px-3 py-2.5 text-muted-foreground">{formatShortDate(p.tanggal_bayar)}</td>
                    <td className="px-3 py-2.5 font-bold text-primary">{data.students.find((s) => s.id === p.student_id)?.nama ?? "Siswa"}</td>
                    <td className="px-3 py-2.5 text-muted-foreground uppercase">{p.metode}</td>
                    <td className="cipher-num px-3 py-2.5 text-right font-bold text-primary">{formatRupiahBulat(p.jumlah)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </KaskelasCard>
    </div>
  );
}
