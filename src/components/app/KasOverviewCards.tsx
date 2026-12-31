import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";

import { KpiCard } from "@/components/app/Admin/KpiCard";
import { formatRupiah } from "@/lib/format";

export function KasOverviewCards({
  saldo,
  totalMasuk,
  totalKeluar,
  badge = "Fokus utama",
}: {
  saldo: number;
  totalMasuk: number;
  totalKeluar: number;
  badge?: string;
}) {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <div className="md:col-span-2 md:row-span-2">
        <KpiCard
          label="Saldo Berjalan"
          value={formatRupiah(saldo)}
          tone="orange"
          hero
          icon={<Wallet className="size-4" aria-hidden="true" />}
          right={
            badge ? (
              <span className="inline-flex items-center rounded-full bg-[#FFAA01]/12 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#8A5200]">
                {badge}
              </span>
            ) : null
          }
        />
      </div>
      <KpiCard
        label="Total Masuk"
        value={formatRupiah(totalMasuk)}
        tone="green"
        icon={<ArrowUpRight className="size-4" aria-hidden="true" />}
      />
      <KpiCard
        label="Total Keluar"
        value={formatRupiah(totalKeluar)}
        tone="red"
        icon={<ArrowDownLeft className="size-4" aria-hidden="true" />}
      />
    </div>
  );
}
