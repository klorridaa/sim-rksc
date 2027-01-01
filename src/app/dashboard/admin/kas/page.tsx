"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { QrisPreview } from "@/components/app/QrisPreview";
import { KaskelasCard, KaskelasPageHeader, KaskelasStatusPill, formatRupiahBulat, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { apiAdminGetBills, apiGenerateQris, apiGetMe, type QrisResponse } from "@/lib/api-client";
import { apiKaskelasRecordKas } from "@/lib/kaskelas-client";
import type { Bill } from "@/lib/app-types";

export default function AdminKasHarianPage() {
  return (
    <AuthGate>
      <KasHarianInner />
    </AuthGate>
  );
}

function KasHarianInner() {
  const { data, loading, mutate } = useKaskelas();
  const [search, setSearch] = React.useState("");
  const [studentId, setStudentId] = React.useState("");
  const [nominal, setNominal] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [bills, setBills] = React.useState<Bill[]>([]);
  const [qris, setQris] = React.useState<QrisResponse | null>(null);
  const [qrisBusy, setQrisBusy] = React.useState(false);
  const [role, setRole] = React.useState<"member" | "admin">("member");
  React.useEffect(() => { let m=true; apiGetMe().then((r)=>{ if(m&&r.ok) setRole(r.data.role); }); return ()=>{m=false;}; }, []);

  const activeStudents = React.useMemo(
    () => (data?.students ?? []).filter((s) => s.aktif).sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    [data]
  );
  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? activeStudents.filter((s) => s.nama.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q))
      : activeStudents;
  }, [activeStudents, search]);

  React.useEffect(() => {
    if (role !== "admin") return;
    let mounted = true;
    apiAdminGetBills().then((res) => { if (mounted && res.ok) setBills(res.data); });
    return () => { mounted = false; };
  }, [role]);

  const effectiveStudentId = studentId && filtered.some((s) => s.id === studentId) ? studentId : "";
  const selected = activeStudents.find((s) => s.id === effectiveStudentId) ?? null;
  const linkedBill = selected?.user_id
    ? bills.find((b) => b.memberId === selected.user_id && (b.status === "belum_bayar" || b.status === "menunggu_verifikasi"))
    : undefined;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const jumlah = Number(nominal);
    const min = data?.settings.kas_per_hari ?? 1000;
    if (!effectiveStudentId) { toast.error("Pilih siswa terlebih dahulu"); return; }
    if (!jumlah || jumlah < min) { toast.error(`Nominal minimal setara 1 hari kas (${formatRupiahBulat(min)})`); return; }
    setBusy(true);
    try {
      const ok = await mutate(() => apiKaskelasRecordKas({ student_id: effectiveStudentId, jumlah }), "Pembayaran kas tersimpan");
      if (ok) { setNominal(""); setQris(null); }
    } finally { setBusy(false); }
  }

  async function generateStudentQris() {
    if (!linkedBill) return;
    setQrisBusy(true);
    const res = await apiGenerateQris({ billId: linkedBill.id });
    setQrisBusy(false);
    if (!res.ok) { toast.error(res.error); return; }
    setQris(res.data);
    toast.success("QRIS dinamis dibuat");
  }

  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Transaksi" title="Kas Harian" subtitle="Catat pembayaran kas siswa. Pembayaran otomatis menutup hari kas berjalan dan menambah saldo dompet." />

      <KaskelasCard>
        {role !== "admin" ? (
          <p className="text-sm text-muted-foreground">Mode lihat saja. Hanya admin/bendahara yang bisa mencatat pembayaran kas harian.</p>
        ) : (
        <form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
          <div className="space-y-3">
            <div>
              <label htmlFor="kasStudentSearch" className="text-xs font-semibold text-muted-foreground">Cari Siswa</label>
              <input
                id="kasStudentSearch"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ketik nama atau no absen"
                className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary"
              />
            </div>
            <div>
              <label htmlFor="kasStudent" className="text-xs font-semibold text-muted-foreground">Pilih Siswa</label>
              <select
                id="kasStudent"
                value={effectiveStudentId}
                onChange={(e) => { setStudentId(e.target.value); setQris(null); }}
                required
                className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary"
              >
                <option value="">{loading ? "Memuat…" : "Pilih siswa"}</option>
                {filtered.map((s) => (
                  <option key={s.id} value={s.id}>{s.nama} · {s.nis || "-"}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="kasAmount" className="text-xs font-semibold text-muted-foreground">Nominal (Rp) · {formatRupiahBulat(data?.settings.kas_per_hari ?? 1000)} / hari</label>
              <input
                id="kasAmount"
                type="number"
                min={data?.settings.kas_per_hari ?? 1000}
                step={1000}
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                required
                className="cipher-input cipher-num mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary"
              />
            </div>
            <button
              type="button"
              onClick={() => setNominal(String(data?.settings.kas_per_hari ?? 1000))}
              className="h-9 rounded-[6px] border border-border bg-white px-3 text-xs font-semibold text-primary hover:bg-muted"
            >
              +1 hari
            </button>
          </div>
          <div>
            <p className="text-xs font-semibold text-muted-foreground">Daftar siswa aktif</p>
            <p className="mt-1 text-xs text-muted-foreground">{filtered.length} siswa {search ? "terfilter" : "aktif"}</p>
            {loading ? (
              <p className="mt-4 text-xs text-muted-foreground">Memuat siswa…</p>
            ) : filtered.length === 0 ? (
              <p className="mt-4 text-xs text-muted-foreground">Tidak ada siswa yang cocok.</p>
            ) : (
              <div className="mt-2 grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1">
                {filtered.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => { setStudentId(s.id); setQris(null); }}
                    className={`rounded-[8px] border px-3 py-2 text-left text-sm transition-colors ${effectiveStudentId === s.id ? "border-accent bg-accent/10" : "border-border bg-white hover:border-primary/30"}`}
                  >
                    <p className="font-bold text-primary">{s.nama}</p>
                    <p className="cipher-num text-[11px] text-muted-foreground">No. {s.nis || "-"}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={busy || !effectiveStudentId} className="cipher-btn h-11 w-full rounded-[6px] bg-emerald-600 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
              {busy ? "Menyimpan…" : "Catat Pembayaran"}
            </button>
          </div>
        </form>
        )}
      </KaskelasCard>

      {role === "admin" ? (
      <KaskelasCard>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="cipher-title text-base font-bold text-primary">Pembayaran via QRIS</h2>
            <p className="cipher-sub mt-0.5 text-xs text-muted-foreground">
              Tagihan QRIS siswa terhubung. Setelah disetujui di <Link href="/dashboard/admin/verifikasi" className="font-bold underline">Verifikasi</Link>, pembayaran otomatis menutup hari kas dan menambah dompet.
            </p>
          </div>
          {linkedBill ? <KaskelasStatusPill text={linkedBill.status} tone="amber" /> : null}
        </div>
        {!selected ? (
          <p className="mt-4 text-sm text-muted-foreground">Pilih siswa terlebih dahulu untuk melihat tagihan QRIS.</p>
        ) : linkedBill ? (
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-2 text-sm">
              <p className="font-bold text-primary">{selected.nama}</p>
              <p className="text-muted-foreground">Periode: {linkedBill.namaPeriode}</p>
              <p className="cipher-num font-bold text-primary">{formatRupiahBulat(linkedBill.nominal)}</p>
              <button
                type="button"
                onClick={() => void generateStudentQris()}
                disabled={qrisBusy}
                className="cipher-btn mt-2 h-10 rounded-[6px] bg-primary px-4 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
              >
                {qrisBusy ? "Membuat QRIS…" : "Tampilkan QRIS Dinamis"}
              </button>
            </div>
            <div className="flex justify-center md:justify-end">
              {qris ? <QrisPreview amount={qris.nominal} dataUrl={qris.dataUrl} /> : <p className="self-center text-xs text-muted-foreground">QRIS belum ditampilkan.</p>}
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Siswa ini belum memiliki tagihan QRIS aktif (atau belum terhubung ke akun anggota).</p>
        )}
      </KaskelasCard>
      ) : null}
    </div>
  );
}
