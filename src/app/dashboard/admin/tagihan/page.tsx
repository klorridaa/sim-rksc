"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

import {
  apiAdminGetBills,
  apiAdminGetSettings,
  apiAdminGetUsers,
  apiAdminUpdateSettings,
} from "@/lib/api-client";
import type { Bill, Member } from "@/lib/app-types";
import { StatusBadge } from "@/components/app/StatusBadge";
import { formatRupiah } from "@/lib/format";
import type { SheetSettings } from "@/lib/sheets-contract";
import {
  formatPeriodeShortLabel,
  listMingguKodeTerakhir,
} from "@/lib/period";
import { computeWeeklyRecap, formatWaPenunggak } from "@/lib/weekly-bills";

type WeeklyFilter = "semua" | "belum_minggu_ini" | "ada_tunggakan";

function copyToClipboard(text: string) {
  if (!text) return Promise.resolve();
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise<void>((resolve, reject) => {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "true");
      ta.style.position = "absolute";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      resolve();
    } catch (e) {
      reject(e);
    }
  });
}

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

  const [filter, setFilter] = React.useState<WeeklyFilter>("semua");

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
      setUsers(u.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data tagihan");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAll();
  }, []);

  const isMingguan = settings?.periode_tagihan === "mingguan";
  const mingguIniCode = isMingguan ? (settings?.periode_aktif ?? "") : "";
  const weekCodes = React.useMemo(
    () => (mingguIniCode ? listMingguKodeTerakhir(mingguIniCode, 6) : []),
    [mingguIniCode]
  );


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
      toast.success("Setting tagihan tersimpan");
      await loadAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan settings");
    } finally {
      setSaveBusy(false);
    }
  }

  const weeklyMatrix = React.useMemo(() => {
    if (!settings || !isMingguan || !mingguIniCode || !weekCodes.length) return null;

    const members = users.filter((u) => u.role === "member" && u.statusAdmin === "active");

    const rows = members
      .map((m) => {
        const memberBills = bills.filter((b) => String(b.memberId) === String(m.id));
        const recap = computeWeeklyRecap({
          bills: memberBills,
          weekCodes,
          mingguIniCode,
          nominalDefault: settings.nominal_default,
        });
        return { member: m, recap };
      })
      .filter((r) => {
        if (filter === "semua") return true;
        if (filter === "belum_minggu_ini") return r.recap.belumBayarMingguIni;
        if (filter === "ada_tunggakan") return r.recap.adaTunggakan;
        return true;
      });

    const allRows = members.map((m) => {
      const memberBills = bills.filter((b) => String(b.memberId) === String(m.id));
      const recap = computeWeeklyRecap({
        bills: memberBills,
        weekCodes,
        mingguIniCode,
        nominalDefault: settings.nominal_default,
      });
      return { member: m, recap };
    });

    const belumBayarMingguIni = allRows
      .filter((r) => r.recap.belumBayarMingguIni)
      .map((r) => ({ nama: r.member.namaLengkap }));

    const adaTunggakan = allRows
      .filter((r) => r.recap.adaTunggakan)
      .map((r) => ({ nama: r.member.namaLengkap, tunggakanMinggu: r.recap.tunggakanMinggu, tunggakanTotal: r.recap.tunggakanTotal }));

    return { rows, belumBayarMingguIni, adaTunggakan };
  }, [bills, filter, isMingguan, mingguIniCode, settings, weekCodes, users]);

  async function onCopyPenunggak() {
    if (!weeklyMatrix) return;
    try {
      const text = formatWaPenunggak({
        mingguIniCode,
        belumBayarMingguIni: weeklyMatrix.belumBayarMingguIni,
        adaTunggakan: weeklyMatrix.adaTunggakan,
      });
      await copyToClipboard(text);
      toast.success("Daftar penunggak tersalin");
    } catch {
      toast.error("Gagal menyalin teks");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>Kelola Tagihan</h1>
        <p className="mt-2 text-sm text-muted-foreground">Generate tagihan, lalu rekap kas mingguan</p>
      </div>

      {loading ? (
        <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">Memuat…</div>
      ) : error ? (
        <div className="rounded-[12px] border border-border bg-white p-4 text-sm font-semibold text-destructive">{error}</div>
      ) : !settings ? (
        <div className="rounded-[12px] border border-border bg-white p-4 text-sm font-semibold text-destructive">
          Gagal memuat setting tagihan. Coba muat ulang halaman.
        </div>
      ) : (
        <div className="rounded-[12px] border border-border bg-white p-4 md:p-5 space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-muted-foreground">Periode tagihan</div>
              <Select value={settings.periode_tagihan} onValueChange={(v) => setSettings((s) => (s ? { ...s, periode_tagihan: v as SheetSettings["periode_tagihan"] } : s))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mingguan">Mingguan</SelectItem>
                  <SelectItem value="bulanan">Bulanan</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-semibold text-muted-foreground">Nominal default</div>
              <Input
                type="number"
                value={String(settings.nominal_default)}
                onChange={(e) => setSettings((s) => (s ? { ...s, nominal_default: Number(e.target.value) } : s))}
              />
            </div>

          </div>

          <div className="mt-2">
            <Button variant="outline" className="h-10 w-full rounded-[6px] border-border bg-transparent text-primary hover:bg-muted md:w-auto" onClick={onSave} disabled={saveBusy}>
              {saveBusy ? "Menyimpan…" : "Simpan setting"}
            </Button>
          </div>

          {isMingguan ? (
            <div className="pt-4 space-y-4">
              <div>
                <div className="text-sm font-bold text-primary">Matriks Kas Mingguan</div>
                <div className="mt-1 text-xs font-semibold text-muted-foreground">
                  6 minggu terakhir dari <span className="cipher-num">{mingguIniCode || "-"}</span>
                </div>
              </div>

              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <Select value={filter} onValueChange={(v) => setFilter(v as WeeklyFilter)}>
                  <SelectTrigger className="w-full md:w-[320px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="semua">Semua</SelectItem>
                    <SelectItem value="belum_minggu_ini">Belum Bayar Minggu Ini</SelectItem>
                    <SelectItem value="ada_tunggakan">Ada Tunggakan</SelectItem>
                  </SelectContent>
                </Select>

                <Button variant="outline" className="h-10 rounded-[6px] border-border bg-transparent text-primary hover:bg-muted" onClick={() => void onCopyPenunggak()} disabled={!weeklyMatrix}>
                  Salin Daftar Penunggak (WA)
                </Button>
              </div>

              <div className="overflow-x-auto rounded-[12px] border border-border">
                <table className="min-w-[700px] w-full border-separate border-spacing-0">
                  <thead>
                    <tr className="text-left cipher-th">
                      <th className="py-3 pr-4">Anggota</th>
                      {weekCodes.map((code) => (
                        <th key={code} className="py-3 pr-2 text-center">
                          {formatPeriodeShortLabel(code)}
                        </th>
                      ))}
                      <th className="py-3 pr-4">Tunggakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(weeklyMatrix?.rows ?? []).map(({ member, recap }) => (
                      <tr key={member.id} className="border-t">
                        <td className="py-3 pr-4">
                          <div className="text-sm font-semibold text-primary">{member.namaLengkap}</div>
                          <div className="mt-0.5 text-xs text-muted-foreground">{member.email}</div>
                        </td>
                        {recap.cells.map((c) => (
                          <td key={c.periodeCode} className="py-3 pr-2 text-center">
                            <StatusBadge status={c.status} className="px-2 py-0.5 text-[10px] inline-flex" />
                          </td>
                        ))}
                        <td className="py-3 pr-4">
                          {recap.adaTunggakan ? (
                            <div>
                              <div className="text-sm font-semibold text-primary">{recap.tunggakanMinggu} mg</div>
                              <div className="mt-0.5 text-xs text-muted-foreground cipher-num">{formatRupiah(recap.tunggakanTotal)}</div>
                            </div>
                          ) : (
                            <div className="text-sm text-muted-foreground">-</div>
                          )}
                        </td>
                      </tr>
                    ))}

                    {weeklyMatrix && weeklyMatrix.rows.length === 0 ? (
                      <tr>
                        <td colSpan={3 + weekCodes.length} className="py-6 text-center text-sm text-muted-foreground">
                          Tidak ada anggota sesuai filter.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
