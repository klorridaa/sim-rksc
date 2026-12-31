"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { StatusBadge } from "@/components/app/StatusBadge";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  apiAdminGetUsers,
  apiAdminSetUserNominal,
  apiAdminSetUserStatus,
} from "@/lib/api-client";
import type { Member } from "@/lib/app-types";
import { toast } from "sonner";

export default function AdminAnggotaPage() {
  return (
    <AuthGate role="admin">
      <AdminAnggotaInner />
    </AuthGate>
  );
}

function AdminAnggotaInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [users, setUsers] = React.useState<Member[]>([]);
  const [tab, setTab] = React.useState<"pending" | "aktif">("pending");

  const [nominalDraft, setNominalDraft] = React.useState<Record<string, string>>({});
  const [busyById, setBusyById] = React.useState<Record<string, boolean>>({});

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiAdminGetUsers();
      if (!res.ok) throw new Error(res.error);
      setUsers(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  React.useEffect(() => {
    const next: Record<string, string> = {};
    for (const u of users) {
      const val = u.nominalOverride;
      next[u.id] = val === undefined ? "" : String(val);
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNominalDraft(next);
  }, [users]);

  const list = React.useMemo(() => {
    if (tab === "pending") return users.filter((u) => u.statusAdmin === "pending");
    return users.filter((u) => u.statusAdmin === "active");
  }, [users, tab]);

  async function onSetStatus(id: string, status: "aktif" | "ditolak") {
    try {
      setBusyById((b) => ({ ...b, [id]: true }));
      const res = await apiAdminSetUserStatus(id, status);
      if (!res.ok) throw new Error(res.error);
      toast.success(status === "aktif" ? "Anggota disetujui" : "Anggota ditolak");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal mengubah status");
    } finally {
      setBusyById((b) => ({ ...b, [id]: false }));
    }
  }

  async function onSaveNominal(id: string) {
    try {
      const raw = nominalDraft[id] ?? "";
      const value = raw === "" ? null : Number(raw);
      if (value !== null && (!Number.isFinite(value) || value < 0)) {
        toast.error("Nominal harus angka >= 0");
        return;
      }

      setBusyById((b) => ({ ...b, [id]: true }));
      const res = await apiAdminSetUserNominal(id, value);
      if (!res.ok) throw new Error(res.error);
      toast.success("Nominal tersimpan");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan nominal");
    } finally {
      setBusyById((b) => ({ ...b, [id]: false }));
    }
  }

  return (
    <div className="space-y-6">
      <div className="cipher-card p-5">
        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="cipher-title uppercase">Kelola Anggota</div>
            <div className="mt-1 cipher-sub">Approve/Tolak + dispensasi nominal tagihan</div>
          </div>
          <div className="text-xs font-semibold text-[#6B6B7F]">{list.length} item</div>
        </div>
      </div>

      {loading ? (
        <div className="cipher-card p-5">Memuat…</div>
      ) : error ? (
        <div className="cipher-card p-5 text-sm font-semibold text-[#FF0020]">{error}</div>
      ) : (
        <div className="cipher-card p-5">
          <Tabs value={tab} onValueChange={(v) => setTab(v as "pending" | "aktif")}>
            <TabsList>
              <TabsTrigger value="pending">Pending</TabsTrigger>
              <TabsTrigger value="aktif">Aktif</TabsTrigger>
            </TabsList>

            <TabsContent value="pending">
              <Table>
                <thead>
                  <tr className="text-left cipher-th">
                    <th className="min-w-[220px]">Nama</th>
                    <th className="min-w-[200px]">Email</th>
                    <th className="min-w-[160px]">Nominal override</th>
                    <th className="min-w-[180px]">Status</th>
                    <th className="min-w-[220px]">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((u) => (
                    <tr key={u.id} className="border-t">
                      <td className="py-3 text-sm font-semibold text-[#0F1432]">{u.namaLengkap}</td>
                      <td className="py-3 text-sm font-semibold text-[#6B6B7F]">{u.email}</td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            value={nominalDraft[u.id] ?? ""}
                            onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))}
                            placeholder="(kosong)"
                          />
                          <Button
                            className="h-9 bg-[#0F1432] text-[#FFFFFF] hover:bg-[#0F1432]/90"
                            onClick={() => onSaveNominal(u.id)}
                            disabled={!!busyById[u.id]}
                          >
                            Simpan
                          </Button>
                        </div>
                      </td>
                      <td className="py-3">
                        <StatusBadge status={u.statusAdmin === "pending" ? "pending" : "aktif"} />
                      </td>
                      <td className="py-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                          <Button
                            className="h-9 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20"
                            onClick={() => onSetStatus(u.id, "aktif")}
                            disabled={!!busyById[u.id]}
                          >
                            Approve
                          </Button>
                          <Button
                            className="h-9 border border-[#FF0020]/30 bg-[#FF0020]/10 text-[#FF0020] hover:bg-[#FF0020]/20"
                            onClick={() => onSetStatus(u.id, "ditolak")}
                            disabled={!!busyById[u.id]}
                          >
                            Tolak
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {list.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm font-semibold text-[#6B6B7F]">Tidak ada pending</td>
                    </tr>
                  ) : null}
                </tbody>
              </Table>
            </TabsContent>

            <TabsContent value="aktif">
              <Table>
                <thead>
                  <tr className="text-left cipher-th">
                    <th className="min-w-[220px]">Nama</th>
                    <th className="min-w-[200px]">Email</th>
                    <th className="min-w-[160px]">Nominal override</th>
                    <th className="min-w-[180px]">Status</th>
                    <th className="min-w-[220px]">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((u) => (
                    <tr key={u.id} className="border-t">
                      <td className="py-3 text-sm font-semibold text-[#0F1432]">{u.namaLengkap}</td>
                      <td className="py-3 text-sm font-semibold text-[#6B6B7F]">{u.email}</td>
                      <td className="py-3">
                        <Input
                          type="number"
                          value={nominalDraft[u.id] ?? ""}
                          onChange={(e) => setNominalDraft((d) => ({ ...d, [u.id]: e.target.value }))}
                          placeholder="(kosong)"
                        />
                        <div className="mt-2">
                          <Button
                            className="h-9 bg-[#0F1432] text-[#FFFFFF] hover:bg-[#0F1432]/90"
                            onClick={() => onSaveNominal(u.id)}
                            disabled={!!busyById[u.id]}
                          >
                            Simpan
                          </Button>
                        </div>
                      </td>
                      <td className="py-3">
                        <StatusBadge status="aktif" />
                      </td>
                      <td className="py-3">
                        <div className="text-xs font-semibold text-[#6B6B7F]">Aktif</div>
                      </td>
                    </tr>
                  ))}

                  {list.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-sm font-semibold text-[#6B6B7F]">Tidak ada anggota aktif</td>
                    </tr>
                  ) : null}
                </tbody>
              </Table>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
