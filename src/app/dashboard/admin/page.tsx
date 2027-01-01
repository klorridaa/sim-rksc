"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { RefDashboard } from "@/components/app/kaskelas/RefDashboard";
import { useKaskelas } from "@/components/app/kaskelas/KaskelasUI";

export default function AdminOverviewPage() {
  return (
    <AuthGate role="admin">
      <AdminOverviewInner />
    </AuthGate>
  );
}

function AdminOverviewInner() {
  const kaskelas = useKaskelas();

  return (
    <div className="space-y-6">
      <div>
        <p className="cipher-num text-[11px] font-bold uppercase tracking-[0.24em] text-muted-foreground">Dashboard</p>
        <div className="mt-2 flex items-center gap-3">
          <span className="h-7 w-1 rounded-full bg-accent" aria-hidden="true" />
          <h1 className="cipher-title text-2xl font-bold tracking-[-0.03em] text-primary sm:text-[28px]">Ringkasan Kas Kelas</h1>
        </div>
        <p className="cipher-sub mt-2 pl-4 text-sm text-muted-foreground">Tahun ajar {kaskelas.data?.settings.tahun_ajar ?? "-"} · Pembaruan realtime</p>
      </div>

      {kaskelas.data ? <RefDashboard snapshot={kaskelas.data} /> : null}
    </div>
  );
}
