"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";
import { StatusBadge } from "@/components/app/StatusBadge";
import { KaskelasCard, KaskelasPageHeader, formatRupiahBulat, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { Button } from "@/components/ui/button";
import { apiAdminGetBills, apiAdminVerifyBill, apiGetMe } from "@/lib/api-client";
import type { Bill } from "@/lib/app-types";
import { apiKaskelasRecordKas } from "@/lib/kaskelas-client";
import { calculateCoverageISO, formatShortDate, todayWibISO } from "@/lib/kaskelas-logic";

export default function AdminKasHarianPage() {
  return (
    <AuthGate role="admin">
      <KasHarianInner />
    </AuthGate>
  );
}

function KasHarianInner() {
  const { data, loading, error, mutate } = useKaskelas();
  const [search, setSearch] = React.useState("");
  const [studentId, setStudentId] = React.useState("");
  const [nominal, setNominal] = React.useState("");
  const [tanggalBayar, setTanggalBayar] = React.useState(() => todayWibISO());
  const [durasi, setDurasi] = React.useState(1);
  const [busy, setBusy] = React.useState(false);
  const [role, setRole] = React.useState<"member" | "admin">("member");
  React.useEffect(() => { let m=true; apiGetMe().then((r)=>{ if(m&&r.ok) setRole(r.data.role); }); return ()=>{m=false;}; }, []);

  const settings = data?.settings;
  const unit = (settings?.mode_periode ?? "harian") === "mingguan" ? "minggu" : "hari";
  const kasPerHari = settings?.kas_per_hari ?? 1000;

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

  const effectiveStudentId = studentId && filtered.some((s) => s.id === studentId) ? studentId : "";

  const nominalValue = nominal !== "" ? nominal : String(durasi * kasPerHari);

  function applyDurasi(n: number) {
    const safe = Math.max(1, Math.floor(n || 1));
    setDurasi(safe);
    setNominal(String(safe * kasPerHari));
  }

  const preview = React.useMemo(() => {
    if (!effectiveStudentId || !settings || !tanggalBayar || durasi < 1) return null;
    try {
      const range = calculateCoverageISO({
        studentId: effectiveStudentId,
        tanggalBayar,
        hariCover: durasi,
        payments: data?.payments ?? [],
        settings,
      });
      return range;
    } catch {
      return null;
    }
  }, [effectiveStudentId, settings, tanggalBayar, durasi, data]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const jumlah = Number(nominalValue);
    const min = kasPerHari;
    if (!effectiveStudentId) { toast.error("Pilih siswa terlebih dahulu"); return; }
    if (!tanggalBayar) { toast.error("Tanggal pembayaran wajib diisi"); return; }
    if (!durasi || durasi < 1) { toast.error("Durasi minimal 1"); return; }
    if (!jumlah || jumlah < min) { toast.error(`Nominal minimal setara 1 ${unit} kas (${formatRupiahBulat(min)})`); return; }
    setBusy(true);
    try {
      const ok = await mutate(
        () => apiKaskelasRecordKas({ student_id: effectiveStudentId, jumlah, tanggal_bayar: tanggalBayar, hari_cover: durasi }),
        "Pembayaran kas tersimpan"
      );
      if (ok) setNominal(String(durasi * kasPerHari));
    } finally { setBusy(false); }
  }

  const presets = [1, 2, 4];

  return (
    <div className="space-y-5">
      <KaskelasPageHeader title="Kas Harian" subtitle="Catat pembayaran kas siswa. Pembayaran otomatis tercatat dan menambah saldo dompet." />

      {role === "admin" ? <CompactVerifikasiPanel /> : null}

      {error ? <div className="rounded-none border border-destructive/20 bg-destructive/5 p-4 text-sm font-semibold text-destructive">Gagal memuat data: {error}</div> : null}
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
                placeholder="Ketik nama atau NIM"
                className="cipher-input mt-1 h-10 w-full rounded-none border border-border bg-white px-3 text-sm text-primary"
              />
            </div>
            <div>
              <label htmlFor="kasStudent" className="text-xs font-semibold text-muted-foreground">Pilih Siswa</label>
              <select
                id="kasStudent"
                value={effectiveStudentId}
                onChange={(e) => setStudentId(e.target.value)}
                required
                className="cipher-input mt-1 h-10 w-full rounded-none border border-border bg-white px-3 text-sm text-primary"
              >
                <option value="">{loading ? "Memuat…" : "Pilih siswa"}</option>
                {filtered.map((s) => (
                  <option key={s.id} value={s.id}>{s.nama} · {s.nis || "-"}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="kasTanggal" className="text-xs font-semibold text-muted-foreground">Tanggal Pembayaran</label>
              <input
                id="kasTanggal"
                type="date"
                value={tanggalBayar}
                onChange={(e) => setTanggalBayar(e.target.value)}
                required
                className="cipher-input mt-1 h-10 w-full rounded-none border border-border bg-white px-3 text-sm text-primary"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-muted-foreground">Jangka Waktu (Cover)</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {presets.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => applyDurasi(n)}
                    className={`h-9 rounded-none border px-3 text-xs font-semibold ${durasi === n ? "border-primary bg-primary text-white" : "border-border bg-white text-primary hover:bg-muted"}`}
                  >
                    +{n} {unit}{n === 4 ? " (1 bulan)" : ""}
                  </button>
                ))}
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span>Custom</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={durasi}
                    onChange={(e) => applyDurasi(Number(e.target.value || 1))}
                    className="cipher-input cipher-num h-9 w-20 rounded-none border border-border bg-white px-2 text-sm text-primary"
                  />
                  <span>{unit}</span>
                </label>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {preview
                  ? <>Cover: <span className="font-semibold text-primary">{formatShortDate(preview.coverDari)} – {formatShortDate(preview.coverSampai)}</span> ({durasi} {unit})</>
                  : "Pilih siswa untuk melihat preview rentang cover."}
              </p>
            </div>

            <div>
              <label htmlFor="kasAmount" className="text-xs font-semibold text-muted-foreground">Nominal (Rp) · {formatRupiahBulat(kasPerHari)} / {unit}</label>
              <input
                id="kasAmount"
                type="number"
                min={kasPerHari}
                step={500}
                value={nominalValue}
                onChange={(e) => setNominal(e.target.value)}
                required
                className="cipher-input cipher-num mt-1 h-10 w-full rounded-none border border-border bg-white px-3 text-sm text-primary"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">Nominal otomatis ikut durasi, bisa diedit manual.</p>
            </div>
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
                    onClick={() => setStudentId(s.id)}
                    className={`rounded-none border px-3 py-2 text-left text-sm transition-colors ${effectiveStudentId === s.id ? "border-accent bg-accent/10" : "border-border bg-white hover:border-primary/30"}`}
                  >
                    <p className="font-bold text-primary">{s.nama}</p>
                    <p className="cipher-num text-[11px] text-muted-foreground">NIM {s.nis || "-"}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="md:col-span-2">
            <button type="submit" disabled={busy || !effectiveStudentId} className="cipher-btn h-11 w-full rounded-none bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
              {busy ? "Menyimpan…" : "Catat Pembayaran"}
            </button>
          </div>
        </form>
        )}
      </KaskelasCard>
    </div>
  );
}

function formatDateTime(iso?: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

function CompactVerifikasiPanel() {
  const [loading, setLoading] = React.useState(true);
  const [bills, setBills] = React.useState<Bill[]>([]);
  const [modal, setModal] = React.useState<{ open: boolean; billId: string; action: "approve" | "reject" }>({ open: false, billId: "", action: "approve" });
  const [busy, setBusy] = React.useState(false);

  const pending = React.useMemo(() => bills.filter((b) => b.status === "menunggu_verifikasi"), [bills]);

  async function load() {
    setLoading(true);
    try {
      const res = await apiAdminGetBills();
      if (res.ok) setBills(res.data);
      else toast.error(res.error || "Gagal memuat klaim verifikasi");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memuat klaim verifikasi");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function onConfirm() {
    const { billId, action } = modal;
    if (!billId || busy) return;
    setBusy(true);
    try {
      const res = await apiAdminVerifyBill(billId, action);
      if (!res.ok) throw new Error(res.error || "Gagal memverifikasi");
      toast.success(action === "approve" ? "Verifikasi disetujui" : "Verifikasi ditolak");
      setModal({ open: false, billId: "", action: "approve" });
      await load();
      window.dispatchEvent(new Event("cipher:pending-verif"));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memverifikasi");
      throw e;
    } finally {
      setBusy(false);
    }
  }

  return (
    <KaskelasCard>
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="cipher-title text-base font-bold text-primary">Menunggu Verifikasi</h2>
          <p className="mt-1 text-xs text-muted-foreground">Klaim pembayaran yang perlu ditinjau admin.</p>
        </div>
        <span className="cipher-num inline-flex min-w-8 items-center justify-center rounded-none border border-border bg-muted px-2 py-1 text-xs font-bold text-primary">{loading ? "…" : pending.length} item</span>
      </div>

      {loading ? (
        <p className="mt-3 text-xs text-muted-foreground">Memuat klaim…</p>
      ) : pending.length === 0 ? (
        <p className="mt-3 rounded-none border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground">Tidak ada klaim menunggu verifikasi.</p>
      ) : (
        <div className="mt-3 space-y-2">
          {pending.map((b) => (
            <div key={b.id} className="flex flex-col gap-2 rounded-none border border-border bg-white px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-bold text-primary">{b.namaLengkap ?? "-"}</p>
                  <StatusBadge status={b.status} className="shrink-0" />
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  <span className="cipher-num font-semibold text-primary">{formatRupiahBulat(b.nominal)}</span>
                  <span className="mx-1.5 text-border">|</span>
                  <span className="cipher-num tracking-[0.12em]">Kode: {(b.kodeKonfirmasi ?? "-").slice(0, 8)}</span>
                  <span className="mx-1.5 text-border">|</span>
                  <span>{formatDateTime(b.waktuKlaimISO)}</span>
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button type="button" disabled={busy} className="h-8 rounded-none bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-500/20 disabled:opacity-50" onClick={() => setModal({ open: true, billId: b.id, action: "approve" })}>Setujui</Button>
                <Button type="button" disabled={busy} className="h-8 rounded-none border border-destructive/30 bg-destructive/10 px-3 text-xs font-semibold text-destructive hover:bg-destructive/20 disabled:opacity-50" onClick={() => setModal({ open: true, billId: b.id, action: "reject" })}>Tolak</Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={modal.open}
        title={modal.action === "approve" ? "Setujui klaim" : "Tolak klaim"}
        description={modal.action === "approve"
          ? "Status tagihan jadi lunas dan transaksi kas otomatis dicatat."
          : "Klaim ditolak. Status tagihan kembali ke belum bayar agar anggota bisa kirim ulang."}
        confirmLabel={modal.action === "approve" ? "Setujui (Lunas)" : "Tolak Klaim"}
        confirmVariant={modal.action === "approve" ? "default" : "destructive"}
        cancelLabel="Batal"
        onOpenChange={(open) => { if (!busy) setModal((m) => ({ ...m, open })); }}
        onConfirm={onConfirm}
        busy={busy}
      />
    </KaskelasCard>
  );
}
