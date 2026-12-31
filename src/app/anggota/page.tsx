"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { apiGetMembersPublic } from "@/lib/api-client";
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
  const [members, setMembers] = React.useState<Array<{ id: string; namaLengkap: string; nim: string; statusBayar: string }>>([]);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      try {
        setLoading(true);
        const res = await apiGetMembersPublic();
        if (!mounted) return;
        if (res.ok) setMembers(res.data);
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
      <div className="rounded-2xl border bg-white p-4">
        <div className="overflow-x-auto">
          <table className="min-w-[720px] w-full border-separate border-spacing-0">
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
                  <td className="py-3 pr-4 text-sm font-semibold text-[#0F1432]">{m.namaLengkap}</td>
                  <td className="py-3 pr-4 text-sm font-semibold text-[#6B6B7F]">
                    <span className="cipher-num">{m.nim}</span>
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
    </div>
  );
}
