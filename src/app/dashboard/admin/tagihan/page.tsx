"use client";

import * as React from "react";
import { toast } from "sonner";

import { AuthGate } from "@/components/app/AuthGate";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table } from "@/components/ui/table";
import { apiAdminGetBills, apiAdminGetSettings, apiAdminGetUsers, apiAdminUpdateSettings } from "@/lib/api-client";
import type { Bill, Member } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";
import { formatPeriodeLabel, getPeriodeKodeIni } from "@/lib/period";
import type { SheetSettings } from "@/lib/sheets-contract";

export default function AdminTagihanPage() {
  return (
    <AuthGate role="admin">
      <AdminTagihanInner />
    </AuthGate>
  );
}

function AdminTagihanInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [settings, setSettings] = React.useState<SheetSettings | null>(null);
  const [bills, setBills] = React.useState<Bill[]>([]);
  const [users, setUsers] = React.useState<Member[]>([]);
  const [saveBusy, setSaveBusy] = React.useState(false);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [s, b, u] = await Promise.all([apiAdminGetSettings(), apiAdminGetBills(), apiAdminGetUsers()]);
      if (!s.ok) throw new Error(s.error);
      if (!b.ok) throw new Error(b.error);
      if (!u.ok) throw new Error(u.error);
      setSettings(s.data);
      setBills(b.data);
      setUsers(u.data.filter((x) => x.statusAdmin === "active"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data tagihan");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [s, b, u] = await Promise.all([apiAdminGetSettings(), apiAdminGetBills(), apiAdminGetUsers()]);
        if (!mounted) return;
        if (!s.ok) throw new Error(s.error);
        if (!b.ok) throw new Error(b.error);
        if (!u.ok) throw new Error(u.error);
        setSettings(s.data);
        setBills(b.data);
        setUsers(u.data.filter((x) => x.statusAdmin === "active"));
      } catch (e) {
        if (mounted) setError(e instanceof Error ? e.message : "Gagal memuat data tagihan");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const periodeAktif = React.useMemo(() => {
    if (!settings) return "";
    return String(settings.periode_aktif || "") || getPeriodeKodeIni(settings.periode_tagihan, new Date());
  }, [settings]);

  const rows = React.useMemo(() => {
    return users.map((u) => {
      const bill = bills.find((b) => b.memberId === u.id && b.periode?.label === periodeAktif) ?? null;
      const nominal = bill?.nominal ?? u.nominalOverride ?? settings?.nominal_default ?? 0;
      return { user: u, bill, nominal };
    });
  }, [users, bills, periodeAktif, settings]);

  async function onSave() {
    if (!settings) return;
    try {
      setSaveBusy(true);
      const patch: Partial<SheetSettings> = {
        periode_tagihan: settings.periode_tagihan,
        nominal_default: settings.nominal_default,
      };
      const res = await apiAdminUpdateSettings(patch);
      if (!res.ok) throw new Error(res.error);
      toast.success("Pengaturan kas tersimpan");
      await loadAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan pengaturan");
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="text-2xl font-bold tracking-tight text-primary">Tagihan Kas</div>
        <div className="mt-1 text-sm text-muted-foreground">Otomatis ikut periode aktif (Asia/Jakarta). Tanpa generate.</div>
      </div>

      {error ? <div className="rounded-md border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{error}</div> : null}

      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-[8px] border border-border bg-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Mode Periode</div>
          <div className="mt-2">
            <Select value={settings?.periode_tagihan ?? "mingguan"} onValueChange={(v) => setSettings((s) => s ? ({ ...s, periode_tagihan: v === "bulanan" ? "bulanan" : "mingguan" }) : s)}>
              <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mingguan">Mingguan</SelectItem>
                <SelectItem value="bulanan">Bulanan</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="rounded-[8px] border border-border bg-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Nominal Default</div>
          <div className="mt-2">
            <Input type="number" min={0} value={settings?.nominal_default ?? 0} onChange={(e) => setSettings((s) => s ? ({ ...s, nominal_default: Number(e.target.value) }) : s)} />
          </div>
        </div>

        <div className="rounded-[8px] border border-border bg-card p-4">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Periode Aktif (otomatis)</div>
          <div className="mt-3 text-lg font-bold text-primary">{periodeAktif ? formatPeriodeLabel(periodeAktif) : "-"}</div>
          <div className="mt-1 text-xs text-muted-foreground">Kode: {periodeAktif || "-"}</div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={() => void onSave()} disabled={saveBusy || !settings}>{saveBusy ? "Menyimpan..." : "Simpan Pengaturan"}</Button>
        <Button variant="outline" onClick={() => void loadAll()} disabled={loading}>Muat Ulang</Button>
      </div>

      <div className="rounded-[8px] border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <div className="font-semibold text-primary">Status Tagihan Periode Aktif</div>
          <div className="text-xs text-muted-foreground">Bill dibuat otomatis saat anggota membuka/mengklaim; status di sini mengikuti data yang ada.</div>
        </div>
        {loading ? <div className="p-4 text-sm text-muted-foreground">Memuat...</div> : rows.length === 0 ? <EmptyState title="Belum ada anggota aktif" description="Anggota aktif akan muncul di sini." /> : (
          <Table>
            <thead><tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground"><th className="px-4 py-3">Nama</th><th className="px-4 py-3">Nominal</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody>
              {rows.map(({ user, bill, nominal }) => (
                <tr key={user.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-3 text-sm text-primary">{user.namaLengkap || user.email}</td>
                  <td className="px-4 py-3 text-sm text-primary">{formatRupiah(nominal)}</td>
                  <td className="px-4 py-3">{bill ? <StatusBadge status={bill.status} /> : <span className="text-xs text-muted-foreground">Belum dibuat (otomatis saat dibuka)</span>}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}
