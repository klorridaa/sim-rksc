"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { KaskelasPageHeader } from "@/components/app/kaskelas/KaskelasUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiAdminGetUsers, apiAdminSetUserNominal, apiAdminSetUserStatus, apiGetMe } from "@/lib/api-client";
import type { Member } from "@/lib/app-types";

export default function AdminAnggotaPage() {
  return (
    <AuthGate>
      <AkunAnggotaSection />
    </AuthGate>
  );
}

function AkunAnggotaSection() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [users, setUsers] = React.useState<Member[]>([]);
  const [tab, setTab] = React.useState<"pending" | "aktif">("pending");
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

  const pendingCount = React.useMemo(() => users.filter((u) => u.statusAdmin === "pending").length, [users]);
  const activeCount = React.useMemo(() => users.filter((u) => u.statusAdmin === "active").length, [users]);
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

  if (loading) return <div className="space-y-5"><KaskelasPageHeader eyebrow="Data Master" title="Daftar Anggota" subtitle="Kelola akun anggota kas kelas." /><div className="cipher-card p-4 md:p-5">Memuat…</div></div>;
  if (error) return <div className="space-y-5"><KaskelasPageHeader eyebrow="Data Master" title="Daftar Anggota" subtitle="Kelola akun anggota kas kelas." /><div className="cipher-card p-4 text-sm font-semibold text-destructive">{error}</div></div>;

  return (
    <div className="space-y-5">
      <KaskelasPageHeader eyebrow="Data Master" title="Daftar Anggota" subtitle="Kelola akun anggota kas kelas." />

      <div className="cipher-card p-4 md:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="cipher-title uppercase">Akun Anggota Kas Kelas</div>
            <div className="mt-1 cipher-sub">Approve/Tolak + dispensasi nominal tagihan</div>
          </div>
          <div className="text-xs font-semibold text-muted-foreground">{list.length} item</div>
        </div>
      </div>

      <Tabs value={role === "admin" ? tab : "aktif"} onValueChange={(v) => setTab(v as "pending" | "aktif")}>
        {role === "admin" ? (
          <div className="w-full max-w-sm">
            <TabsList className="grid h-auto w-full grid-cols-2 gap-1 rounded-xl border border-border bg-muted/60 p-1">
              <TabsTrigger
                value="pending"
                className="min-h-[40px] cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-white/70 hover:text-primary data-active:border-border/60 data-active:bg-white data-active:text-primary data-active:shadow-sm"
              >
                <span>Pending</span>
                <span className="cipher-num ml-1.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground group-data-active/tabs:bg-primary/10 group-data-active/tabs:text-primary">{pendingCount}</span>
              </TabsTrigger>
              <TabsTrigger
                value="aktif"
                className="min-h-[40px] cursor-pointer rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-white/70 hover:text-primary data-active:border-border/60 data-active:bg-white data-active:text-primary data-active:shadow-sm"
              >
                <span>Aktif</span>
                <span className="cipher-num ml-1.5 inline-flex min-w-[20px] items-center justify-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground group-data-active/tabs:bg-primary/10 group-data-active/tabs:text-primary">{activeCount}</span>
              </TabsTrigger>
            </TabsList>
          </div>
        ) : null}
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
                          {role === "admin" ? (
                            <div className="flex items-center gap-2">
                              <Input type="number" className="min-w-0 flex-1" value={nominalDraft[u.id] ?? ""} onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))} placeholder="(kosong)" />
                              <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => onSaveNominal(u.id)} disabled={!!busyById[u.id]}>Simpan</Button>
                            </div>
                          ) : (
                            <span className="text-sm text-muted-foreground">{u.nominalOverride === undefined ? "Default" : `Rp ${u.nominalOverride.toLocaleString("id-ID")}`}</span>
                          )}
                        </td>
                        <td className="py-3"><StatusBadge status={tab === "pending" ? "pending" : "aktif"} /></td>
                        <td className="py-3">
                          {role === "admin" && tab === "pending" ? (
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                              <Button className="bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20" onClick={() => onSetStatus(u.id, "aktif")} disabled={!!busyById[u.id]}>Approve</Button>
                              <Button className="border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20" onClick={() => onSetStatus(u.id, "ditolak")} disabled={!!busyById[u.id]}>Tolak</Button>
                            </div>
                          ) : <div className="text-xs font-semibold text-muted-foreground">{tab === "pending" ? "Pending" : "Aktif"}</div>}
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
                      {role === "admin" ? (
                        <div className="mt-1.5 flex gap-2">
                          <Input type="number" className="min-w-0 flex-1" value={nominalDraft[u.id] ?? ""} onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))} placeholder="(kosong)" />
                          <Button className="bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => onSaveNominal(u.id)} disabled={!!busyById[u.id]}>Simpan</Button>
                        </div>
                      ) : (
                        <div className="mt-1.5 text-sm text-muted-foreground">{u.nominalOverride === undefined ? "Default" : `Rp ${u.nominalOverride.toLocaleString("id-ID")}`}</div>
                      )}
                    </div>
                    {role === "admin" && tab === "pending" ? (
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
