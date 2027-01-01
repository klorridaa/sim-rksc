"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";
import { KaskelasCard, KaskelasPageHeader, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import {
  apiKaskelasExportBackup,
  apiKaskelasImportBackup,
  apiKaskelasReset,
  apiKaskelasUpdateSettings,
} from "@/lib/kaskelas-client";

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
  const [busy, setBusy] = React.useState(false);
  const [dirty, setDirty] = React.useState(false);
  const [resetOpen, setResetOpen] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const formKasPerHari = dirty ? kasPerHari : String(data?.settings.kas_per_hari ?? "");
  const formStartDate = dirty ? startDate : (data?.settings.start_date ?? "");
  const formEndDate = dirty ? endDate : (data?.settings.end_date ?? "");
  const formTahunAjar = dirty ? tahunAjar : (data?.settings.tahun_ajar ?? "");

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

          <KaskelasCard className="border-destructive/30">
            <h2 className="cipher-title text-base font-bold text-destructive">Zona Berbahaya</h2>
            <p className="cipher-sub mt-1 text-xs text-muted-foreground">Reset semua data kas, siswa, dompet, penarikan, dan histori KasKelas di Firestore.</p>
            <button type="button" onClick={() => setResetOpen(true)} className="mt-4 h-10 w-full rounded-[6px] border border-destructive/40 bg-destructive/5 text-sm font-bold text-destructive hover:bg-destructive/10">
              Reset Data
            </button>
          </KaskelasCard>
        </div>
      </div>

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
