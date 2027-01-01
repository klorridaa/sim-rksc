"use client";

import * as React from "react";
import { toast } from "sonner";

import { apiGetKaskelas } from "@/lib/kaskelas-client";
import type { KaskelasSnapshot } from "@/lib/kaskelas-logic";

export function formatRupiahBulat(n: number): string {
  return `Rp ${Math.round(n || 0).toLocaleString("id-ID")}`;
}

export function useKaskelas() {
  const [data, setData] = React.useState<KaskelasSnapshot | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const refresh = React.useCallback(async () => {
    setLoading(true);
    const res = await apiGetKaskelas();
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      toast.error(res.error);
      return;
    }
    setError(null);
    setData(res.data);
  }, []);

  React.useEffect(() => {
    let mounted = true;
    apiGetKaskelas().then((res) => {
      if (!mounted) return;
      setLoading(false);
      if (!res.ok) { setError(res.error); return; }
      setError(null);
      setData(res.data);
    });
    return () => { mounted = false; };
  }, []);

  const mutate = React.useCallback(async <T,>(fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, successMsg: string) => {
    const res = await fn();
    if (!res.ok) { toast.error(res.error); return false; }
    toast.success(successMsg);
    await refresh();
    return true;
  }, [refresh]);

  return { data, loading, error, refresh, mutate };
}

export function KaskelasPageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="cipher-num text-xs font-bold uppercase tracking-[0.28em] text-muted-foreground">{eyebrow}</p>
        <h1 className="cipher-title mt-1 text-2xl font-bold tracking-[-0.03em] text-primary md:text-3xl">{title}</h1>
        {subtitle ? <p className="cipher-sub mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function KaskelasCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`cipher-card p-4 md:p-5 ${className}`}>{children}</section>;
}

export function KaskelasStatusPill({ text, tone }: { text: string; tone: "rose" | "emerald" | "amber" | "navy" }) {
  const cls =
    tone === "rose"
      ? "bg-destructive/10 text-destructive"
      : tone === "emerald"
        ? "bg-emerald-50 text-emerald-700"
        : tone === "amber"
          ? "bg-accent/15 text-primary"
          : "bg-muted text-primary";
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${cls}`}>{text}</span>;
}
