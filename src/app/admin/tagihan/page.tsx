"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

import {
  apiAdminGenerateBills,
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
  formatPeriodeLabel,
  formatPeriodeShortLabel,
  getMingguKodeIni,
  getMingguKodeOffsetWeeks,
  listMingguKodeTerakhir,
  normalizePeriodeCode,
  parsePeriode,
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
  const [genBusy, setGenBusy] = React.useState(false);

  const [filter, setFilter] = React.useState<WeeklyFilter>("semua");
  const [modalOpen, setModalOpen] = React.useState(false);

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

  const periodeForApi = React.useMemo(() => {
    if (!settings) return "";
    return normalizePeriodeCode(settings.periode_aktif);
  }, [settings]);

  const parsedPeriode = React.useMemo(() => {
    if (!periodeForApi) return null;
    const parsed = parsePeriode(periodeForApi);
    return parsed.kind === "unknown" ? null : parsed;
  }, [periodeForApi]);

  const isMingguan = settings?.periode_tagihan === "mingguan";
  const mingguIniCode = isMingguan ? (parsedPeriode?.kind === "weekly" ? parsedPeriode.code : "") : "";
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
        periode_aktif: settings.periode_aktif,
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

  async function onGenerate() {
    if (!settings) return;
    if (!periodeForApi || !parsedPeriode) {
      toast.error("periode_aktif harus format YYYY/MM atau YYYY-Www");
      return;
    }

    if (isMingguan && parsedPeriode.kind !== "weekly") {
      toast.error("Mode mingguan butuh periode_aktif format YYYY-Www");
      return;
    }
    if (!isMingguan && parsedPeriode.kind !== "monthly") {
      toast.error("Mode bulanan butuh periode_aktif format YYYY/MM (atau YYYY-MM)");
      return;
    }

    try {
      setGenBusy(true);
      const patchRes = await apiAdminUpdateSettings({ periode_aktif: periodeForApi });
      if (!patchRes.ok) throw new Error(patchRes.error);

      const res = await apiAdminGenerateBills(new Date().toISOString(), periodeForApi);
      if (!res.ok) throw new Error(res.error);

      toast.success(`Tagihan digenerate: ${res.data.created} anggota`);
      setModalOpen(false);
      await loadAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal generate tagihan");
    } finally {
      setGenBusy(false);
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
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Kelola Tagihan</h1>
        <p className="mt-2 text-sm text-[#6B6B6B]">Generate tagihan, lalu rekap kas mingguan</p>
      </div>

      {loading || !settings ? (
        <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">Memuat…</div>
      ) : error ? (
        <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 text-sm font-semibold text-[#FF0020]">{error}</div>
      ) : (
        <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5 space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#6B6B6B]">Periode tagihan</div>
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
              <div className="text-xs font-semibold text-[#6B6B6B]">Nominal default</div>
              <Input
                type="number"
                value={String(settings.nominal_default)}
                onChange={(e) => setSettings((s) => (s ? { ...s, nominal_default: Number(e.target.value) } : s))}
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <div className="text-xs font-semibold text-[#6B6B6B]">Periode aktif</div>
              <Input
                value={settings.periode_aktif}
                onChange={(e) => setSettings((s) => (s ? { ...s, periode_aktif: e.target.value } : s))}
                placeholder={isMingguan ? "YYYY-Www (contoh: 2026-W53)" : "YYYY-MM (contoh: 2026-12)"}
              />

              {isMingguan ? (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 rounded-[6px] border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]"
                      onClick={() => setSettings((s) => (s ? { ...s, periode_aktif: getMingguKodeIni(new Date()) } : s))}
                    >
                      Minggu Ini
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 rounded-[6px] border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]"
                      onClick={() => setSettings((s) => (s ? { ...s, periode_aktif: getMingguKodeOffsetWeeks(1, new Date()) } : s))}
                    >
                      Minggu Depan
                    </Button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#6B6B6B]">Pilih tanggal (mengambil minggu ISO)</div>
                      <Input
                        type="date"
                        className="rounded-[6px] border-[#E8E8EC]"
                        onChange={(e) => {
                          const v = e.target.value;
                          if (!v) return;
                          const d = new Date(v);
                          const code = getMingguKodeIni(d);
                          setSettings((s) => (s ? { ...s, periode_aktif: code } : s));
                        }}
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-[#6B6B6B]">Periode terpilih</div>
                      <div className="text-sm font-semibold text-[#0F1432]">
                        {periodeForApi ? formatPeriodeLabel(periodeForApi) : "-"}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-1 text-xs text-[#6B6B6B]">
                  Untuk generate tagihan, butuh format YYYY/MM. Input YYYY-MM otomatis dikonversi.
                </div>
              )}
            </div>
          </div>

          <div className="mt-2 grid gap-3 md:flex md:items-center md:justify-between">
            <Button variant="outline" className="h-10 w-full rounded-[6px] border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA] md:w-auto" onClick={onSave} disabled={saveBusy}>
              {saveBusy ? "Menyimpan…" : "Simpan setting"}
            </Button>

            <Button
              className="h-10 w-full rounded-[6px] bg-[#FFAA01] text-[#0F1432] hover:bg-[#E59900] md:w-auto"
              onClick={() => setModalOpen(true)}
              disabled={!periodeForApi || genBusy}
            >
              Generate Tagihan Periode Ini
            </Button>
          </div>

          {isMingguan ? (
            <div className="pt-4 space-y-4">
              <div>
                <div className="text-sm font-bold text-[#0F1432]">Matriks Kas Mingguan</div>
                <div className="mt-1 text-xs font-semibold text-[#6B6B7F]">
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

                <Button variant="outline" className="h-10 rounded-[6px] border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]" onClick={() => void onCopyPenunggak()} disabled={!weeklyMatrix}>
                  Salin Daftar Penunggak (WA)
                </Button>
              </div>

              <div className="overflow-x-auto rounded-[12px] border border-[#E8E8EC]">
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
                          <div className="text-sm font-semibold text-[#0F1432]">{member.namaLengkap}</div>
                          <div className="mt-0.5 text-xs text-[#6B6B6B]">{member.email}</div>
                        </td>
                        {recap.cells.map((c) => (
                          <td key={c.periodeCode} className="py-3 pr-2 text-center">
                            <StatusBadge status={c.status} className="px-2 py-0.5 text-[10px] inline-flex" />
                          </td>
                        ))}
                        <td className="py-3 pr-4">
                          {recap.adaTunggakan ? (
                            <div>
                              <div className="text-sm font-semibold text-[#0F1432]">{recap.tunggakanMinggu} mg</div>
                              <div className="mt-0.5 text-xs text-[#6B6B6B] cipher-num">{formatRupiah(recap.tunggakanTotal)}</div>
                            </div>
                          ) : (
                            <div className="text-sm text-[#9C9C9C]">-</div>
                          )}
                        </td>
                      </tr>
                    ))}

                    {weeklyMatrix && weeklyMatrix.rows.length === 0 ? (
                      <tr>
                        <td colSpan={3 + weekCodes.length} className="py-6 text-center text-sm text-[#6B6B6B]">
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

      <ConfirmModal
        open={modalOpen}
        title="Generate tagihan"
        description={periodeForApi ? `Periode: ${periodeForApi}. Nominal default: ${settings?.nominal_default ?? 0}.` : "Periode invalid"}
        confirmLabel={genBusy ? "Memproses…" : "Generate"}
        confirmVariant="default"
        cancelLabel="Batal"
        onOpenChange={(open) => setModalOpen(open)}
        onConfirm={onGenerate}
      />
    </div>
  );
}
