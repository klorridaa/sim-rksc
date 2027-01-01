"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ClipboardList, MessageCircle, QrCode } from "lucide-react";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";
import { KaskelasCard, KaskelasPageHeader, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import {
  apiKaskelasExportBackup,
  apiKaskelasImportBackup,
  apiKaskelasReset,
  apiKaskelasUpdateSettings,
} from "@/lib/kaskelas-client";

const SISTEM_LINKS = [
  { href: "/dashboard/admin/tagihan", label: "Kelola Tagihan", desc: "Pengaturan tagihan kas kelas", icon: ClipboardList },
  { href: "/dashboard/admin/qris", label: "Kelola QRIS", desc: "Atur QRIS statis untuk pembayaran", icon: QrCode },
  { href: "/dashboard/admin/whatsapp", label: "Kelola WhatsApp", desc: "Nomor & template pesan WhatsApp", icon: MessageCircle },
] as const;

const HARI_KAS_OPTIONS = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
  { value: 6, label: "Sabtu" },
  { value: 0, label: "Minggu" },
] as const;

export default function AdminPengaturanPage() {
  return (
    <AuthGate role="admin">
      <PengaturanInner />
    </AuthGate>
  );
}

function PengaturanInner() {
  const { data, mutate, refresh } = useKaskelas();
  const [kasPerHari, setKasPerHari] = React.useState("1000");
  const [startDate, setStartDate] = React.useState("");
  const [endDate, setEndDate] = React.useState("");
  const [tahunAjar, setTahunAjar] = React.useState("");
  const [hariKas, setHariKas] = React.useState<number[]>([1,2,3,4,5]);
  const [busy, setBusy] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const formKasPerHari = dirty ? kasPerHari : String(data?.settings.kas_per_hari ?? "");
  const formStartDate = dirty ? startDate : (data?.settings.start_date ?? "");
  const formEndDate = dirty ? endDate : (data?.settings.end_date ?? "");
  const formTahunAjar = dirty ? tahunAjar : (data?.settings.tahun_ajar ?? "");
  const formHariKas = dirty ? hariKas : (data?.settings.hari_kas?.length ? data.settings.hari_kas : [1,2,3,4,5]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const ok = await mutate(
        () => apiKaskelasUpdateSettings({
          kas_per_hari: Number(formKasPerHari),
          start_date: formStartDate,
          end_date: formEndDate,
          tahun_ajar: formTahunAjar.trim(),
          hari_kas: formHariKas,
        }),
        "Pengaturan diperbarui"
      );
      if (ok) setDirty(false);
    } finally {
      setBusy(false);
    }
  }

  async function handleBackup() {
    const res = await apiKaskelasExportBackup();
    if (!res.ok) { toast.error(res.error); return; }
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kaskelas-backup-${formTahunAjar || "data"}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup data berhasil diunduh");
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>;
      const res = await apiKaskelasImportBackup(parsed);
      if (!res.ok) { toast.error(res.error); return; }
      toast.success("Backup berhasil diimpor ke Firestore");
      await refresh();
    } catch {
      toast.error("Gagal mengimpor data. Pastikan file backup benar.");
    } finally {
      e.target.value = "";
    }
  }

  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Preferensi" title="Pengaturan Aplikasi" subtitle="Seluruh pengaturan, backup, dan data tersimpan di Cloud Firestore." />

      <div className="grid gap-5 lg:grid-cols-3">
        <KaskelasCard className="lg:col-span-2">
          <h2 className="cipher-title mb-4 text-base font-bold text-primary">Jadwal & Nominal Kas</h2>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div>
              <label htmlFor="settingKasPerHari" className="text-xs font-semibold text-muted-foreground">Kas per Hari (Rp)</label>
              <input id="settingKasPerHari" type="number" min="500" step="500" value={formKasPerHari} onChange={(e) => { setDirty(true); setKasPerHari(e.target.value); }} required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="settingStartDate" className="text-xs font-semibold text-muted-foreground">Mulai Tahun Ajar</label>
                <input id="settingStartDate" type="date" value={formStartDate} onChange={(e) => { setDirty(true); setStartDate(e.target.value); }} required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
              </div>
              <div>
                <label htmlFor="settingEndDate" className="text-xs font-semibold text-muted-foreground">Akhir Tahun Ajar</label>
                <input id="settingEndDate" type="date" value={formEndDate} onChange={(e) => { setDirty(true); setEndDate(e.target.value); }} required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
              </div>
            </div>
            <div>
              <label htmlFor="settingSchoolYear" className="text-xs font-semibold text-muted-foreground">Label Tahun Ajar</label>
              <input id="settingSchoolYear" value={formTahunAjar} onChange={(e) => { setDirty(true); setTahunAjar(e.target.value); }} placeholder="Contoh: 2025" required className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Hari Kas / Jadwal Pemungutan</p>
              <p className="mt-1 text-xs text-muted-foreground">Pilih hari aktif. Rekap, tunggakan, dan status lunas mengikuti jadwal ini.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {HARI_KAS_OPTIONS.map((d) => {
                  const active = formHariKas.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => {
                        const base = formHariKas;
                        const next = active ? base.filter((x) => x !== d.value) : [...base, d.value];
                        const normalized = next.length ? Array.from(new Set(next)).sort((a,b)=>a-b) : base; // minimal 1 hari
                        setDirty(true);
                        setHariKas(normalized);
                      }}
                      className={`h-9 rounded-[6px] border px-3 text-xs font-semibold ${active ? "border-primary bg-primary text-white" : "border-border bg-white text-primary hover:bg-muted"}`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="submit" disabled={busy} className="cipher-btn h-11 w-full rounded-[6px] bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
              {busy ? "Menyimpan…" : "Simpan Pengaturan"}
            </button>
          </form>
        </KaskelasCard>

        <div className="space-y-4">
          <KaskelasCard>
            <h2 className="cipher-title text-base font-bold text-primary">Backup &amp; Import</h2>
            <p className="cipher-sub mt-1 text-xs text-muted-foreground">Unduh cadangan data Firestore atau impor file JSON hasil backup.</p>
            <div className="mt-4 space-y-2">
              <button type="button" onClick={() => void handleBackup()} className="h-10 w-full rounded-[6px] border border-border bg-white text-sm font-bold text-primary hover:bg-muted">Backup Data</button>
              <button type="button" onClick={() => fileRef.current?.click()} className="h-10 w-full rounded-[6px] border border-border bg-white text-sm font-bold text-primary hover:bg-muted">Import Data</button>
              <input ref={fileRef} type="file" accept="application/json" onChange={(e) => void handleImport(e)} className="hidden" />
            </div>
          </KaskelasCard>

        </div>
      </div>

      <KaskelasCard>
        <div className="mb-4">
          <p className="cipher-num text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Manajemen Lanjutan</p>
          <h2 className="cipher-title mt-1 text-base font-bold text-primary">Sistem Kas Kelas</h2>
          <p className="cipher-sub mt-1 text-xs text-muted-foreground">Akses fitur admin lanjutan: transaksi, QRIS, dan WhatsApp.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {SISTEM_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-start gap-3 rounded-[8px] border border-border bg-white p-4 transition-colors hover:border-primary/30 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-primary/5 text-primary group-hover:bg-primary group-hover:text-white">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-primary">{item.label}</span>
                  <span className="cipher-sub mt-0.5 block text-xs text-muted-foreground">{item.desc}</span>
                </span>
              </Link>
            );
          })}
        </div>
      </KaskelasCard>
          <KaskelasCard className="border-destructive/30">
            <h2 className="cipher-title text-base font-bold text-destructive">Zona Berbahaya</h2>
            <p className="cipher-sub mt-1 text-xs text-muted-foreground">Reset semua data kas, siswa, dompet, penarikan, dan histori KasKelas di Firestore.</p>
            <button type="button" onClick={() => setResetOpen(true)} className="mt-4 h-10 w-full rounded-[6px] border border-destructive/40 bg-destructive/5 text-sm font-bold text-destructive hover:bg-destructive/10">
              Reset Data
            </button>
          </KaskelasCard>

      <ConfirmModal
        open={resetOpen}
        title="Reset semua data KasKelas?"
        description="Tindakan ini menghapus siswa, pembayaran kas, penarikan, dompet, dan pengaturan KasKelas di Firestore. Data tidak bisa dikembalikan."
        confirmLabel="Reset Data"
        confirmVariant="destructive"
        onOpenChange={setResetOpen}
        onConfirm={async () => {
          const res = await apiKaskelasReset();
          if (!res.ok) { toast.error(res.error); return; }
          toast.success("Aplikasi kembali ke kondisi awal");
          await refresh();
        }}
      />
    </div>
  );
}
