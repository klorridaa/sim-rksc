"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { KaskelasCard, KaskelasPageHeader, KaskelasStatusPill, useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiAdminGetUsers, apiAdminSetUserNominal, apiAdminSetUserStatus } from "@/lib/api-client";
import { apiKaskelasCreateStudent, apiKaskelasDeleteStudent, apiKaskelasUpdateStudent } from "@/lib/kaskelas-client";
import type { Member } from "@/lib/app-types";
import { formatShortDate } from "@/lib/kaskelas-logic";

export default function AdminAnggotaPage() {
  return (
    <AuthGate role="admin">
      <Inner />
    </AuthGate>
  );
}

function Inner() {
  const [tab, setTab] = React.useState<"siswa" | "akun">("siswa");
  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Data Master" title="Daftar Anggota" subtitle="Kelola siswa kas harian dan akun anggota kas kelas." />
      <div className="flex gap-2">
        <button type="button" onClick={() => setTab("siswa")} className={"h-9 rounded-[6px] px-4 text-sm font-semibold border " + (tab === "siswa" ? "bg-primary text-white border-primary" : "bg-white text-primary border-border")}>Siswa (Kas Harian)</button>
        <button type="button" onClick={() => setTab("akun")} className={"h-9 rounded-[6px] px-4 text-sm font-semibold border " + (tab === "akun" ? "bg-primary text-white border-primary" : "bg-white text-primary border-border")}>Akun Anggota (Kas Kelas)</button>
      </div>
      {tab === "akun" ? <AkunAnggotaSection /> : <SiswaSection />}
    </div>
  );
}

function SiswaSection() {
  const { data, loading, mutate } = useKaskelas();
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [nama, setNama] = React.useState("");
  const [nis, setNis] = React.useState("");
  const [aktif, setAktif] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [deleteTarget, setDeleteTarget] = React.useState<{ id: string; nama: string } | null>(null);

  function resetForm() { setEditingId(null); setNama(""); setNis(""); setAktif(true); }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nama.trim() || !nis.trim()) { toast.error("Nama dan No Absen wajib diisi"); return; }
    setBusy(true);
    try {
      const ok = editingId
        ? await mutate(() => apiKaskelasUpdateStudent(editingId, { nama, nis, aktif }), "Data siswa diperbarui")
        : await mutate(() => apiKaskelasCreateStudent({ nama, nis, aktif }), "Siswa berhasil ditambahkan");
      if (ok) resetForm();
    } finally { setBusy(false); }
  }

  function startEdit(student: { id: string; nama: string; nis: string; aktif: boolean }) {
    setEditingId(student.id); setNama(student.nama); setNis(student.nis); setAktif(student.aktif);
  }

  const students = React.useMemo(() => [...(data?.students ?? [])].sort((a, b) => a.nama.localeCompare(b.nama, "id")), [data]);

  return (
    <div className="space-y-5">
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
              <button type="submit" disabled={busy} className="cipher-btn h-10 w-full rounded-[6px] bg-primary text-sm font-bold text-white hover:opacity-90 disabled:opacity-50">{busy ? "Menyimpan…" : editingId ? "Perbarui" : "Simpan"}</button>
              <div className="flex gap-3">
                <button type="button" onClick={() => { resetForm(); document.getElementById("studentName")?.focus(); }} className="h-10 flex-1 rounded-[6px] border border-border bg-white text-sm font-semibold text-primary hover:bg-muted">+ Tambah Siswa</button>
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
                <tr><th className="px-3 py-2.5 text-left">Nama</th><th className="px-3 py-2.5 text-left">No Absen</th><th className="px-3 py-2.5 text-left">Status</th><th className="px-3 py-2.5 text-left">Daftar</th><th className="px-3 py-2.5 text-right">Aksi</th></tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Memuat…</td></tr>
                ) : students.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">Belum ada siswa yang terdaftar</td></tr>
                ) : students.map((student) => (
                  <tr key={student.id} className="border-b border-border">
                    <td className="px-3 py-2.5 font-bold text-primary">{student.nama}</td>
                    <td className="px-3 py-2.5 text-muted-foreground">{student.nis}</td>
                    <td className="px-3 py-2.5">
                      <button type="button" title="Klik untuk mengubah status aktif" onClick={() => void mutate(() => apiKaskelasUpdateStudent(student.id, { aktif: !student.aktif }), "Status siswa diperbarui")}>
                        <KaskelasStatusPill text={student.aktif ? "Aktif" : "Nonaktif"} tone={student.aktif ? "emerald" : "navy"} />
                      </button>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{formatShortDate(student.tanggal_daftar)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-3">
                      <button type="button" onClick={() => startEdit(student)} className="text-xs font-bold text-primary hover:underline">Edit</button>
                      <button type="button" onClick={() => setDeleteTarget({ id: student.id, nama: student.nama })} className="text-xs font-bold text-destructive hover:underline">Hapus</button>
                    </td>
                  </tr>
                ))}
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

function AkunAnggotaSection() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [users, setUsers] = React.useState<Member[]>([]);
  const [tab, setTab] = React.useState<"pending" | "aktif">("pending");
  const [nominalDraft, setNominalDraft] = React.useState<Record<string, string>>({});
  const [busyById, setBusyById] = React.useState<Record<string, boolean>>({});

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiAdminGetUsers();
      if (!res.ok) throw new Error(res.error);
      setUsers(res.data);
      const next: Record<string, string> = {};
      for (const u of res.data) next[u.id] = u.nominalOverride === undefined ? "" : String(u.nominalOverride);
      setNominalDraft(next);
    } catch (e) { setError(e instanceof Error ? e.message : "Gagal memuat data"); }
    finally { setLoading(false); }
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
  React.useEffect(() => { void load(); }, [load]);

  const list = React.useMemo(() => users.filter((u) => tab === "pending" ? u.statusAdmin === "pending" : u.statusAdmin === "active"), [users, tab]);

  async function onSetStatus(id: string, status: "aktif" | "ditolak") {
    try {
      setBusyById((b) => ({ ...b, [id]: true }));
      const res = await apiAdminSetUserStatus(id, status);
      if (!res.ok) throw new Error(res.error);
      toast.success(status === "aktif" ? "Anggota disetujui" : "Anggota ditolak");
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Gagal mengubah status"); }
    finally { setBusyById((b) => ({ ...b, [id]: false })); }
  }

  async function onSaveNominal(id: string) {
    try {
      const raw = nominalDraft[id] ?? "";
      const value = raw === "" ? null : Number(raw);
      if (value !== null && (!Number.isFinite(value) || value < 0)) { toast.error("Nominal harus angka >= 0"); return; }
      setBusyById((b) => ({ ...b, [id]: true }));
      const res = await apiAdminSetUserNominal(id, value);
      if (!res.ok) throw new Error(res.error);
      toast.success("Nominal tersimpan");
      await load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Gagal menyimpan nominal"); }
    finally { setBusyById((b) => ({ ...b, [id]: false })); }
  }

  if (loading) return <div className="cipher-card p-4 md:p-5">Memuat…</div>;
  if (error) return <div className="cipher-card p-4 text-sm font-semibold text-destructive">{error}</div>;

  return (
    <div className="space-y-4">
      <div className="cipher-card p-4 md:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="cipher-title uppercase">Akun Anggota Kas Kelas</div>
            <div className="mt-1 cipher-sub">Approve/Tolak + dispensasi nominal tagihan</div>
          </div>
          <div className="text-xs font-semibold text-muted-foreground">{list.length} item</div>
        </div>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as "pending" | "aktif")}>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="pending" className="min-h-[40px]">Pending</TabsTrigger>
          <TabsTrigger value="aktif" className="min-h-[40px]">Aktif</TabsTrigger>
        </TabsList>
        <TabsContent value={tab} className="mt-4">
          {list.length === 0 ? (
            <EmptyState title={tab === "pending" ? "Tidak ada pendaftar pending" : "Belum ada anggota aktif"} description={tab === "pending" ? "Pendaftaran baru akan muncul di sini untuk disetujui." : "Anggota yang disetujui akan tampil di sini."} />
          ) : (
            <div className="cipher-card p-4 md:p-5">
              <div className="hidden overflow-x-auto sm:block">
                <Table>
                  <thead><tr className="text-left cipher-th"><th className="min-w-[180px]">Nama</th><th className="min-w-[180px]">Email</th><th className="min-w-[200px]">Nominal override</th><th className="min-w-[120px]">Status</th><th className="min-w-[190px]">Aksi</th></tr></thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id} className="border-t">
                        <td className="py-3 text-sm font-semibold text-primary">{u.namaLengkap}</td>
                        <td className="py-3 text-sm font-semibold text-muted-foreground">{u.email}</td>
                        <td className="py-3">
                          <div className="flex items-center gap-2">
                            <Input type="number" className="min-w-0 flex-1" value={nominalDraft[u.id] ?? ""} onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))} placeholder="(kosong)" />
                            <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => onSaveNominal(u.id)} disabled={!!busyById[u.id]}>Simpan</Button>
                          </div>
                        </td>
                        <td className="py-3"><StatusBadge status={tab === "pending" ? "pending" : "aktif"} /></td>
                        <td className="py-3">
                          {tab === "pending" ? (
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                              <Button className="bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20" onClick={() => onSetStatus(u.id, "aktif")} disabled={!!busyById[u.id]}>Approve</Button>
                              <Button className="border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20" onClick={() => onSetStatus(u.id, "ditolak")} disabled={!!busyById[u.id]}>Tolak</Button>
                            </div>
                          ) : <div className="text-xs font-semibold text-muted-foreground">Aktif</div>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              <div className="space-y-3 sm:hidden">
                {list.map((u) => (
                  <div key={u.id} className="rounded-xl border bg-muted/50 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><div className="text-sm font-bold text-primary break-words">{u.namaLengkap}</div><div className="mt-0.5 text-xs font-semibold text-muted-foreground break-all">{u.email}</div></div>
                      <StatusBadge status={tab === "pending" ? "pending" : "aktif"} className="shrink-0" />
                    </div>
                    <div className="mt-3">
                      <div className="text-xs font-semibold text-muted-foreground">Nominal override</div>
                      <div className="mt-1.5 flex gap-2">
                        <Input type="number" className="min-w-0 flex-1" value={nominalDraft[u.id] ?? ""} onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))} placeholder="(kosong)" />
                        <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => onSaveNominal(u.id)} disabled={!!busyById[u.id]}>Simpan</Button>
                      </div>
                    </div>
                    {tab === "pending" ? (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <Button className="bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20" onClick={() => onSetStatus(u.id, "aktif")} disabled={!!busyById[u.id]}>Approve</Button>
                        <Button className="border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20" onClick={() => onSetStatus(u.id, "ditolak")} disabled={!!busyById[u.id]}>Tolak</Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
