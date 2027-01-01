"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { KaskelasCard, KaskelasPageHeader, formatRupiahBulat, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { apiKaskelasCreateWithdrawal } from "@/lib/kaskelas-client";
import { apiGetMe } from "@/lib/api-client";
import { todayWibISO } from "@/lib/kaskelas-logic";

export default function AdminPenarikanPage() {
  return (
    <AuthGate>
      <PenarikanInner />
    </AuthGate>
  );
}

function PenarikanInner() {
  const { data, loading, mutate } = useKaskelas();
  const [tanggal, setTanggal] = React.useState(() => todayWibISO());
  const [jumlah, setJumlah] = React.useState("");
  const [alasan, setAlasan] = React.useState("");
  const [dibuatOleh, setDibuatOleh] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [role, setRole] = React.useState<"member" | "admin">("member");
  React.useEffect(() => { let m=true; apiGetMe().then((r)=>{ if(m&&r.ok) setRole(r.data.role); }); return ()=>{m=false;}; }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tanggal || !jumlah || !alasan.trim() || !dibuatOleh.trim()) {
      toast.error("Lengkapi data penarikan");
      return;
    }
    setBusy(true);
    try {
      const ok = await mutate(
        () => apiKaskelasCreateWithdrawal({ tanggal, jumlah: Number(jumlah), alasan: alasan.trim(), dibuat_oleh: dibuatOleh.trim() }),
        "Pengeluaran dompet dicatat"
      );
      if (ok) {
        setJumlah("");
        setAlasan("");
        setTanggal(todayWibISO());
      }
    } finally {
      setBusy(false);
    }
  }

  function exportCsv() {
    const rows = data?.withdrawals ?? [];
    const csv = ["Tanggal,Jumlah,Alasan,Bendahara", ...rows.map((w) => [w.tanggal, w.jumlah, `"${w.alasan.replace(/"/g, '""')}"`, `"${w.dibuat_oleh.replace(/"/g, '""')}"`].join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "riwayat-penarikan-kaskelas.csv";
    a.click();
    URL.revokeObjectURL(a.href);
    toast.success("CSV diunduh");
  }

  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Log Aktivitas" title="Riwayat Penarikan Dompet" subtitle="Catat pengeluaran dompet beserta alasan dan bendahara." />

      <KaskelasCard>
        {role !== "admin" ? (
          <p className="text-sm text-muted-foreground">Mode lihat saja. Hanya admin/bendahara yang bisa mencatat penarikan.</p>
        ) : (
        <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
          <div>
            <label htmlFor="withdrawDate" className="text-xs font-semibold text-muted-foreground">Tanggal</label>
            <input id="withdrawDate" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
          </div>
          <div>
            <label htmlFor="withdrawAmount" className="text-xs font-semibold text-muted-foreground">Nominal (mengurangi dompet)</label>
            <input id="withdrawAmount" type="number" min="1000" step="1000" value={jumlah} onChange={(e) => setJumlah(e.target.value)} placeholder="Rp" required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
          </div>
          <div>
            <label htmlFor="withdrawReason" className="text-xs font-semibold text-muted-foreground">Alasan Penarikan</label>
            <input id="withdrawReason" value={alasan} onChange={(e) => setAlasan(e.target.value)} placeholder="Contoh: Beli perlengkapan" required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
          </div>
          <div>
            <label htmlFor="withdrawAuthor" className="text-xs font-semibold text-muted-foreground">Dibuat oleh</label>
            <input id="withdrawAuthor" value={dibuatOleh} onChange={(e) => setDibuatOleh(e.target.value)} placeholder="Nama bendahara" required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={busy} className="cipher-btn h-11 w-full rounded-[6px] bg-destructive text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
              {busy ? "Menyimpan…" : "Catat Pengeluaran"}
            </button>
          </div>
        </form>
        )}
      </KaskelasCard>

      <KaskelasCard>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="cipher-title text-base font-bold text-primary">Riwayat Penarikan</h2>
            <p className="cipher-sub text-xs text-muted-foreground">Urut terbaru · Saldo dompet: {formatRupiahBulat(data?.dompet ?? 0)}</p>
          </div>
          <button type="button" onClick={exportCsv} className="h-9 rounded-[6px] border border-border bg-white px-3 text-xs font-bold text-primary hover:bg-muted">Ekspor CSV</button>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-muted text-[11px] font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left">Tanggal</th>
                <th className="px-3 py-2.5 text-left">Jumlah</th>
                <th className="px-3 py-2.5 text-left">Alasan</th>
                <th className="px-3 py-2.5 text-left">Bendahara</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Memuat…</td></tr>
              ) : !data?.withdrawals.length ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Belum ada pengeluaran dompet</td></tr>
              ) : (
                data.withdrawals.map((w) => (
                  <tr key={w.id} className="border-b border-border">
                    <td className="px-3 py-2.5 text-muted-foreground">{w.tanggal}</td>
                    <td className="cipher-num px-3 py-2.5 font-bold text-destructive">{formatRupiahBulat(w.jumlah)}</td>
                    <td className="px-3 py-2.5 text-primary">{w.alasan}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{w.dibuat_oleh}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </KaskelasCard>
    </div>
  );
}
