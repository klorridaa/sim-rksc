"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { apiGetMembersPublic } from "@/lib/api-client";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { LoadingSkeleton } from "@/components/app/LoadingSkeleton";

export default function AnggotaPage() {
  return (
    <AuthGate role="member">
      <AnggotaInner />
    </AuthGate>
  );
}

function AnggotaInner() {
  const [loading, setLoading] = React.useState(true);
  const [members, setMembers] = React.useState<
    Array<{ id: string; namaLengkap: string; nim?: string; statusBayar: string; mingguan?: unknown[] }>
  >([]);


  React.useEffect(() => {
    let mounted = true;
    async function run() {
      try {
        setLoading(true);
        const res = await apiGetMembersPublic();
        if (!mounted) return;
        if (res.ok) {
          setMembers(res.data.members);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => {
      mounted = false;
    };
  }, []);

  if (loading) return <LoadingSkeleton lines={10} />;

  return (
    <div className="space-y-4">
      {members.length === 0 ? (
        <EmptyState title="Belum ada anggota" description="Daftar anggota akan tampil setelah admin menyetujui pendaftaran." />
      ) : (
        <div className="cipher-card p-4">
          <div className="space-y-3 sm:hidden">
            {members.map((m) => (
              <div key={m.id} className="rounded-none border bg-muted/50 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-primary break-words">{m.namaLengkap}</div>
                    <div className="mt-0.5 text-xs font-semibold text-muted-foreground break-all">NIM {m.nim || "-"}</div>
                  </div>
                  <StatusBadge
                    status={m.statusBayar as "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak"}
                    className="shrink-0"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <table className="min-w-[560px] w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left cipher-th">
                  <th className="py-3 pr-4">Nama</th>
                  <th className="py-3 pr-4">NIM</th>
                  <th className="py-3 pr-4">Status</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-t">
                    <td className="py-3 pr-4 text-sm font-semibold text-primary">{m.namaLengkap}</td>
                    <td className="py-3 pr-4 text-sm font-semibold text-muted-foreground">
                      <span className="cipher-num">{m.nim || "-"}</span>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge status={m.statusBayar as "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak"} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
