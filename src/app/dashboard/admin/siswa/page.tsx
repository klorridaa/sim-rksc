"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { EmptyState } from "@/components/app/EmptyState";
import { KaskelasPageHeader } from "@/components/app/kaskelas/KaskelasUI";
import { Table } from "@/components/ui/table";
import { apiAdminGetUsers } from "@/lib/api-client";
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

  const load = React.useCallback(async () => {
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
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch
  React.useEffect(() => { void load(); }, [load]);

  const list = React.useMemo(() => [...users].sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, "id")), [users]);

  if (loading) return <div className="space-y-5"><KaskelasPageHeader title="Daftar Anggota" subtitle="Daftar anggota terdaftar." /><div className="cipher-card p-4 md:p-5">Memuat…</div></div>;
  if (error) return <div className="space-y-5"><KaskelasPageHeader title="Daftar Anggota" subtitle="Daftar anggota terdaftar." /><div className="cipher-card p-4 text-sm font-semibold text-destructive">{error}</div></div>;

  return (
    <div className="space-y-5">
      <KaskelasPageHeader title="Daftar Anggota" subtitle="Daftar anggota terdaftar." />

      <div className="cipher-card p-4 md:p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="cipher-title uppercase">Akun Anggota Kas Kelas</div>
            <div className="mt-1 cipher-sub">Daftar anggota terdaftar</div>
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
                  <thead><tr className="text-left cipher-th"><th className="min-w-[220px]">Nama</th><th className="min-w-[220px]">Email</th></tr></thead>
                  <tbody>
                    {list.map((u) => (
                      <tr key={u.id} className="border-t">
                        <td className="py-3 text-sm font-semibold text-primary">{u.namaLengkap}</td>
                        <td className="py-3 text-sm font-semibold text-muted-foreground">{u.email}</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
              <div className="space-y-3 sm:hidden">
                {list.map((u) => (
                  <div key={u.id} className="rounded-none border bg-muted/50 p-4">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-primary break-words">{u.namaLengkap}</div>
                      <div className="mt-0.5 text-xs font-semibold text-muted-foreground break-all">{u.email}</div>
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
