"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { MemberPaymentPanel } from "@/components/app/MemberPaymentPanel";
import { RefDashboard } from "@/components/app/kaskelas/RefDashboard";
import { useKaskelas } from "@/components/app/kaskelas/KaskelasUI";
import { apiGetMe } from "@/lib/api-client";

export default function DashboardPage() {
  return (
    <AuthGate>
      <DashboardInner />
    </AuthGate>
  );
}

function DashboardInner() {
  const kaskelas = useKaskelas();
  const [role, setRole] = React.useState<"member" | "admin" | null>(null);

  React.useEffect(() => {
    let mounted = true;
    apiGetMe().then((res) => {
      if (!mounted || !res.ok) return;
      setRole(res.data.role);
    });
    return () => { mounted = false; };
  }, []);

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

      {role === "member" ? <MemberPaymentPanel /> : null}
      {kaskelas.error ? (
        <div className="rounded-[10px] border border-destructive/20 bg-destructive/5 p-4 text-sm font-semibold text-destructive">
          Gagal memuat ringkasan kas: {kaskelas.error}
        </div>
      ) : null}
      {kaskelas.loading && !kaskelas.data ? (
        <div className="rounded-[10px] border border-border bg-white p-4 text-sm text-muted-foreground">Memuat ringkasan kas...</div>
      ) : null}
      {kaskelas.data ? <RefDashboard snapshot={kaskelas.data} /> : null}
    </div>
  );
}
