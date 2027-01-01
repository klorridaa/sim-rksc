"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { apiGetBillsMe } from "@/lib/api-client";
import { CurrencyText } from "@/components/app/CurrencyText";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { LoadingSkeleton } from "@/components/app/LoadingSkeleton";
import type { Bill } from "@/lib/app-types";

import { Button } from "@/components/ui/button";
import { Table } from "@/components/ui/table";

const FILTERS = [
  { key: "semua", label: "Semua" },
  { key: "belum_bayar", label: "Belum bayar" },
  { key: "menunggu_verifikasi", label: "Menunggu verifikasi" },
  { key: "lunas", label: "Lunas" },
  { key: "ditolak", label: "Ditolak" },
] as const;

export default function RiwayatPage() {
  return (
    <AuthGate role="member">
      <RiwayatInner />
    </AuthGate>
  );
}

function RiwayatInner() {
  const [loading, setLoading] = React.useState(true);
  const [filter, setFilter] = React.useState<(typeof FILTERS)[number]["key"]>("semua");
  const [bills, setBills] = React.useState<Bill[]>([]);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      try {
        setLoading(true);
        const res = await apiGetBillsMe();
        if (!mounted) return;
        if (res.ok) setBills(res.data);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => {
      mounted = false;
    };
  }, []);

  const filtered = React.useMemo(() => {
    if (filter === "semua") return bills;
    return bills.filter((b) => b.status === filter);
  }, [bills, filter]);

  if (loading) return <LoadingSkeleton lines={8} />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {FILTERS.map(({ key, label }) => {
          const active = filter === key;
          return (
            <Button
              key={key}
              variant={active ? "default" : "outline"}
              className={active ? "w-full bg-accent text-primary sm:w-auto" : "w-full border-primary/20 sm:w-auto"}
              onClick={() => setFilter(key)}
            >
              {label}
            </Button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat"
          description={filter === "semua" ? "Belum ada tagihan untuk ditampilkan." : "Tidak ada tagihan dengan status ini."}
        />
      ) : (
        <div className="cipher-card p-4">
          <div className="space-y-3 sm:hidden">
            {filtered.map((b) => (
              <div key={b.id} className="rounded-none border bg-muted/50 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-muted-foreground">Tanggal</div>
                    <div className="text-sm font-bold text-primary">{b.waktuKlaimISO ? new Date(b.waktuKlaimISO).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-"}</div>
                  </div>
                  <StatusBadge status={b.status} />
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5">
                  <div className="text-sm font-black text-primary cipher-num">
                    <CurrencyText value={b.nominal} />
                  </div>
                  <div className="text-xs font-semibold text-muted-foreground">
                    Kode: <span className="cipher-num text-primary">{b.kodeKonfirmasi ?? "-"}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <Table>
              <thead>
                <tr className="text-left cipher-th">
                  <th className="min-w-[120px]">Tanggal</th>
                  <th className="min-w-[120px]">Nominal</th>
                  <th className="min-w-[180px]">Status</th>
                  <th className="min-w-[160px]">Kode</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id} className="border-t">
                    <td className="py-3 text-sm font-semibold text-primary">{b.waktuKlaimISO ? new Date(b.waktuKlaimISO).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-"}</td>
                    <td className="py-3 text-sm font-semibold text-primary">
                      <CurrencyText value={b.nominal} />
                    </td>
                    <td className="py-3">
                      <StatusBadge status={b.status} />
                    </td>
                    <td className="py-3 text-sm font-semibold text-muted-foreground">
                      <span className="cipher-num">{b.kodeKonfirmasi ?? "-"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
