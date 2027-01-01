"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";
import { KaskelasCard, KaskelasPageHeader, KaskelasStatusPill, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import {
  apiKaskelasCreateStudent,
  apiKaskelasDeleteStudent,
  apiKaskelasUpdateStudent,
} from "@/lib/kaskelas-client";
import { formatShortDate } from "@/lib/kaskelas-logic";

export default function AdminSiswaPage() {
  return (
    <AuthGate role="admin">
      <SiswaInner />
    </AuthGate>
  );
}

function SiswaInner() {
  const { data, loading, mutate } = useKaskelas();
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [nama, setNama] = React.useState("");
  const [nis, setNis] = React.useState("");
  const [aktif, setAktif] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; nama: string } | null>(null);

  function resetForm() {
    setEditingId(null);
    setNama("");
    setNis("");
    setAktif(true);
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nama.trim() || !nis.trim()) { toast.error("Nama dan No Absen wajib diisi"); return; }
    setBusy(true);
    try {
      const ok = editingId
        ? await mutate(() => apiKaskelasUpdateStudent(editingId, { nama, nis, aktif }), "Data siswa diperbarui")
        : await mutate(() => apiKaskelasCreateStudent({ nama, nis, aktif }), "Siswa berhasil ditambahkan");
      if (ok) resetForm();
    } finally {
      setBusy(false);
    }
  }

  function startEdit(student: { id: string; nama: string; nis: string; aktif: boolean }) {
    setEditingId(student.id);
    setNama(student.nama);
    setNis(student.nis);
    setAktif(student.aktif);
  }

  const students = React.useMemo(
    () => [...(data?.students ?? [])].sort((a, b) => a.nama.localeCompare(b.nama, "id")),
    [data]
  );

  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Data Master" title="Daftar Siswa" subtitle="Tambah, edit, nonaktifkan, atau hapus siswa. Data tersimpan di Cloud Firestore." />

      <div className="grid gap-5 lg:grid-cols-3">
        <KaskelasCard>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="cipher-title text-base font-bold text-primary">{editingId ? "Edit Siswa" : "Tambah Siswa"}</h2>
            <span className="text-xs text-muted-foreground">CRUD siswa</span>
          </div>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div>
              <label htmlFor="studentName" className="text-xs font-semibold text-muted-foreground">Nama Lengkap</label>
              <input id="studentName" value={nama} onChange={(e) => setNama(e.target.value)} required placeholder="ex: Ahmad" className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
            </div>
            <div>
              <label htmlFor="studentNis" className="text-xs font-semibold text-muted-foreground">No Absen</label>
              <input id="studentNis" value={nis} onChange={(e) => setNis(e.target.value)} required placeholder="Nomor absen" className="cipher-input mt-1 h-10 w-full rounded-[6px] border border-border bg-white px-3 text-sm text-primary" />
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-primary">
              <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
              Status aktif
            </label>
            <div className="flex flex-col gap-3">
              <button type="submit" disabled={busy} className="cipher-btn h-10 w-full rounded-[6px] bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">
                {busy ? "Menyimpan…" : editingId ? "Perbarui" : "Simpan"}
              </button>
              <div className="flex gap-3">
                <button type="button" onClick={() => { resetForm(); document.getElementById("studentName")?.focus(); }} className="h-10 flex-1 rounded-[6px] border border-border bg-white text-sm font-semibold text-primary hover:bg-muted">
                  + Tambah Siswa
                </button>
                <button type="reset" onClick={resetForm} className="h-10 rounded-[6px] border border-border bg-white px-4 text-sm font-semibold text-muted-foreground hover:bg-muted">Reset</button>
              </div>
            </div>
          </form>
        </KaskelasCard>

        <KaskelasCard className="lg:col-span-2">
          <div className="mb-4">
            <h2 className="cipher-title text-base font-bold text-primary">Siswa Terdaftar</h2>
            <p className="cipher-sub text-xs text-muted-foreground">Klik edit atau ubah status langsung dari tabel</p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-muted text-[11px] font-bold uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5 text-left">Nama</th>
                  <th className="px-3 py-2.5 text-left">No Absen</th>
                  <th className="px-3 py-2.5 text-left">Status</th>
                  <th className="px-3 py-2.5 text-left">Daftar</th>
                  <th className="px-3 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Memuat…</td></tr>
                ) : students.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Belum ada siswa yang terdaftar</td></tr>
                ) : (
                  students.map((student) => (
                    <tr key={student.id} className="border-b border-border">
                      <td className="px-3 py-2.5 font-bold text-primary">{student.nama}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{student.nis}</td>
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          title="Klik untuk mengubah status aktif"
                          onClick={() => void mutate(() => apiKaskelasUpdateStudent(student.id, { aktif: !student.aktif }), "Status siswa diperbarui")}
                        >
                          <KaskelasStatusPill text={student.aktif ? "Aktif" : "Nonaktif"} tone={student.aktif ? "emerald" : "navy"} />
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">{formatShortDate(student.tanggal_daftar)}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-3">
                        <button type="button" onClick={() => startEdit(student)} className="text-xs font-bold text-primary hover:underline">Edit</button>
                        <button type="button" onClick={() => setDeleteTarget({ id: student.id, nama: student.nama })} className="text-xs font-bold text-destructive hover:underline">Hapus</button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </KaskelasCard>
      </div>

      <ConfirmModal
        open={deleteTarget !== null}
        title={`Hapus ${deleteTarget?.nama ?? ""}?`}
        description="Data siswa akan dihapus, tetapi histori pembayaran tetap tersimpan."
        confirmLabel="Hapus"
        confirmVariant="destructive"
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await mutate(() => apiKaskelasDeleteStudent(deleteTarget.id), "Siswa dihapus");
          if (editingId === deleteTarget.id) resetForm();
        }}
      />
    </div>
  );
}
