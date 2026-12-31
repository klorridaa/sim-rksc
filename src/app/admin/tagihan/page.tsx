"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { apiAdminGenerateBills, apiAdminGetSettings, apiAdminUpdateSettings } from "@/lib/api-client";
import type { SheetSettings } from "@/lib/sheets-contract";
import { toast } from "sonner";

function toSheetPeriode(input: string) {
  const s = String(input || "").trim();
  if (!s) return "";
  if (/^\d{4}\/\d{2}$/.test(s)) return s;
  // YYYY-MM
  if (/^\d{4}-\d{2}$/.test(s)) return s.replace("-", "/");
  return "";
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

  const [saveBusy, setSaveBusy] = React.useState(false);
  const [genBusy, setGenBusy] = React.useState(false);

  const [modalOpen, setModalOpen] = React.useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiAdminGetSettings();
      if (!res.ok) throw new Error(res.error);
      setSettings(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat settings");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  const periodeForApi = React.useMemo(() => {
    if (!settings) return "";
    return toSheetPeriode(settings.periode_aktif);
  }, [settings]);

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
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan settings");
    } finally {
      setSaveBusy(false);
    }
  }

  async function onGenerate() {
    if (!settings) return;
    if (!periodeForApi) {
      toast.error("periode_aktif harus format YYYY-MM atau YYYY/MM");
      return;
    }

    try {
      setGenBusy(true);
      // pastikan periode aktif ikut ter-update
      const patchRes = await apiAdminUpdateSettings({ periode_aktif: periodeForApi });
      if (!patchRes.ok) throw new Error(patchRes.error);

      const res = await apiAdminGenerateBills(new Date().toISOString(), periodeForApi);
      if (!res.ok) throw new Error(res.error);

      toast.success(`Tagihan digenerate: ${res.data.created} anggota`);
      setModalOpen(false);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal generate tagihan");
    } finally {
      setGenBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="cipher-card p-4 md:p-5">
        <div>
          <div className="cipher-title uppercase">Kelola Tagihan</div>
          <div className="mt-1 cipher-sub">Set periode + nominal, lalu generate tagihan periode ini</div>
        </div>
      </div>

      {loading || !settings ? (
        <div className="cipher-card p-4 md:p-5">Memuat…</div>
      ) : error ? (
        <div className="cipher-card p-4 text-sm font-semibold text-[#FF0020]">{error}</div>
      ) : (
        <div className="cipher-card p-4 md:p-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#6B6B7F]">Periode tagihan</div>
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
              <div className="text-xs font-semibold text-[#6B6B7F]">Nominal default</div>
              <Input
                type="number"
                value={String(settings.nominal_default)}
                onChange={(e) => setSettings((s) => (s ? { ...s, nominal_default: Number(e.target.value) } : s))}
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <div className="text-xs font-semibold text-[#6B6B7F]">Periode aktif</div>
              <Input
                value={settings.periode_aktif}
                onChange={(e) => setSettings((s) => (s ? { ...s, periode_aktif: e.target.value } : s))}
                placeholder="YYYY-MM (contoh: 2026-12)"
              />
              <div className="mt-1 text-xs font-semibold text-[#6B6B7F]">
                Untuk generate tagihan, sistem butuh format YYYY/MM. Input YYYY-MM otomatis dikonversi.
              </div>
              <div className="mt-2 text-xs font-semibold text-[#6B6B7F]">
                Preview periode API: <span className="cipher-num">{periodeForApi || "-"}</span>
              </div>
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:flex md:items-center md:justify-between">
            <Button className="h-10 w-full bg-[#0F1432] text-[#FFFFFF] hover:bg-[#0F1432]/90 md:w-auto" onClick={onSave} disabled={saveBusy}>
              {saveBusy ? "Menyimpan…" : "Simpan setting"}
            </Button>

            <Button
              className="h-10 w-full bg-[#FFAA01] text-[#0F1432] hover:bg-[#FFAA01]/90 md:w-auto"
              onClick={() => setModalOpen(true)}
              disabled={!periodeForApi || genBusy}
            >
              Generate Tagihan Periode Ini
            </Button>
          </div>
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
