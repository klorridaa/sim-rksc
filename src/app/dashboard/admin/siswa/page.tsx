"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { EmptyState } from "@/components/app/EmptyState";
import { KaskelasPageHeader } from "@/components/app/kaskelas/KaskelasUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { apiAdminGetUsers, apiAdminSetUserNominal, apiGetMe } from "@/lib/api-client";
import type { Member } from "@/lib/app-types";

export default function AdminAnggotaPage() {
  return (
    <AuthGate role="admin">
      <AkunAnggotaSection />
    </AuthGate>
  );
}

function AkunAnggotaSection() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [users, setUsers] = React.useState<Member[]>([]);
  const [nominalDraft, setNominalDraft] = React.useState<Record<string, string>>({});
  const [busyById, setBusyById] = React.useState<Record<string, boolean>>({});
  const [role, setRole] = React.useState<"member" | "admin">("member");

  React.useEffect(() => { let m=true; apiGetMe().then((r)=>{ if(m&&r.ok) setRole(r.data.role); }); return ()=>{m=false;}; }, []);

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

  const list = React.useMemo(() => [...users].sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, "id")), [users]);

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

  if (loading) return <div className="space-y-5"><KaskelasPageHeader title="Daftar Anggota" subtitle="Kelola akun anggota kas kelas." /><div className="cipher-card p-4 md:p-5">Memuat…</div></div>;
  if (error) return <div className="space-y-5"><KaskelasPageHeader title="Daftar Anggota" subtitle="Kelola akun anggota kas kelas." /><div className="cipher-card p-4 text-sm font-semibold text-destructive">{error}</div></div>;

  return (
    <div className="space-y-5">
      <KaskelasPageHeader title="Daftar Anggota" subtitle="Kelola akun anggota kas kelas." />

      <div className="cipher-card p-4 md:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="cipher-title uppercase">Akun Anggota Kas Kelas</div>
            <div className="mt-1 cipher-sub">Daftar anggota terdaftar & dispensasi nominal tagihan</div>
          </div>
          <div className="text-xs font-semibold text-muted-foreground">{list.length} anggota</div>
        </div>

        <div className="mt-4">
          {list.length === 0 ? (
            <EmptyState title="Belum ada anggota terdaftar" description="Anggota yang sudah terdaftar akan tampil di sini." />
          ) : (
            <>
              <div className="hidden overflow-x-auto sm:block">
                <Table>
                  <thead><tr className="text-left cipher-th"><th className="min-w-[180px]">Nama</th><th className="min-w-[180px]">Email</th><th className="min-w-[220px]">Nominal override</th></tr></thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id} className="border-t">
                        <td className="py-3 text-sm font-semibold text-primary">{u.namaLengkap}</td>
                        <td className="py-3 text-sm font-semibold text-muted-foreground">{u.email}</td>
                        <td className="py-3">
                          {role === "admin" ? (
                            <div className="flex items-center gap-2">
                              <Input type="number" className="min-w-0 flex-1" value={nominalDraft[u.id] ?? ""} onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))} placeholder="(kosong = default)" />
                              <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => onSaveNominal(u.id)} disabled={!!busyById[u.id]}>Simpan</Button>
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">{u.nominalOverride === undefined ? "Default" : `Rp ${u.nominalOverride.toLocaleString("id-ID")}`}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              <div className="space-y-3 sm:hidden">
                {list.map((u) => (
                  <div key={u.id} className="rounded-xl border bg-muted/50 p-4">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-primary break-words">{u.namaLengkap}</div>
                      <div className="mt-0.5 text-xs font-semibold text-muted-foreground break-all">{u.email}</div>
                    </div>
                    <div className="mt-3">
                      <div className="text-xs font-semibold text-muted-foreground">Nominal override</div>
                      {role === "admin" ? (
                        <div className="mt-1.5 flex gap-2">
                          <Input type="number" className="min-w-0 flex-1" value={nominalDraft[u.id] ?? ""} onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))} placeholder="(kosong = default)" />
                          <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => onSaveNominal(u.id)} disabled={!!busyById[u.id]}>Simpan</Button>
                        </div>
                      ) : (
                        <div className="mt-1.5 text-sm text-muted-foreground">{u.nominalOverride === undefined ? "Default" : `Rp ${u.nominalOverride.toLocaleString("id-ID")}`}</div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
