"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { apiAdminGetSettings, apiAdminUpdateSettings, apiGenerateQris } from "@/lib/api-client";
import { toNumberOrZero } from "@/lib/format";
import type { SheetSettings } from "@/lib/sheets-contract";
import { QrisPreview } from "@/components/app/QrisPreview";
import { toast } from "sonner";

export default function AdminQrisPage() {
  return (
    <AuthGate role="admin">
      <AdminQrisInner />
    </AuthGate>
  );
}

function maskHint(value: string) {
  const s = String(value || "");
  if (s.length <= 8) return "*".repeat(s.length);
  return `${s.slice(0, 4)}…${s.slice(-4)}`;
}

function AdminQrisInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [settings, setSettings] = React.useState<SheetSettings | null>(null);
  const [qrisDraft, setQrisDraft] = React.useState("");
  const [showStatic, setShowStatic] = React.useState(false);
  const [saveBusy, setSaveBusy] = React.useState(false);

  const [previewNominal, setPreviewNominal] = React.useState<string>("2000");
  const [previewBusy, setPreviewBusy] = React.useState(false);
  const [preview, setPreview] = React.useState<{ dataUrl?: string } | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiAdminGetSettings();
      if (!res.ok) throw new Error(res.error);
      setSettings(res.data);
      setQrisDraft(String(res.data.qris_static || ""));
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

  async function onSave() {
    if (!settings) return;
    try {
      setSaveBusy(true);
      const res = await apiAdminUpdateSettings({ qris_static: qrisDraft });
      if (!res.ok) throw new Error(res.error);
      toast.success("QRIS statis tersimpan");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSaveBusy(false);
    }
  }

  async function onPreview() {
    if (previewBusy) return;
    try {
      const nominal = Number(previewNominal);
      if (!Number.isFinite(nominal) || nominal <= 0) {
        toast.error("Nominal preview harus bilangan bulat positif");
        return;
      }
      setPreviewBusy(true);
      const res = await apiGenerateQris({ nominal });
      if (!res.ok) throw new Error(res.error);
      setPreview({ dataUrl: res.data.dataUrl });
      toast.success("Preview QRIS dinamis siap");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal preview");
    } finally {
      setPreviewBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Kelola QRIS</h1>
        <p className="mt-2 text-sm text-[#6B6B6B]">Set qris_static admin + preview QRIS dinamis</p>
      </div>

      {loading ? (
        <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">Memuat…</div>
      ) : error ? (
        <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 text-sm font-semibold text-[#FF0020]">{error}</div>
      ) : !settings ? (
        <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 text-sm font-semibold text-[#FF0020]">
          Gagal memuat setting QRIS. Coba muat ulang halaman.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 md:gap-6">
          <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">
            <div className="text-sm font-bold text-[#0F1432]">qris_static</div>
            <div className="mt-1 text-xs text-[#FF0020]">Simpan aman. Jangan bagikan ke user.</div>

            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs font-semibold text-[#6B6B6B]">Nilai statis</div>
                <Button
                  variant="outline"
                  className="h-9 rounded-[6px] border-[#E8E8EC] bg-transparent px-3 text-xs text-[#0F1432] hover:bg-[#FAFAFA]"
                  onClick={() => setShowStatic((s) => !s)}
                >
                  {showStatic ? "Sembunyikan" : "Lihat"}
                </Button>
              </div>

              <Input
                type={showStatic ? "text" : "password"}
                value={showStatic ? qrisDraft : maskHint(qrisDraft)}
                onChange={(e) => setQrisDraft(e.target.value)}
                placeholder="Tempel qris_static"
                className="h-11 rounded-[6px] border-[#E8E8EC] focus-visible:ring-[3px] focus-visible:ring-[#FFAA01]/20"
              />

              <div className="text-xs text-[#6B6B6B]">
                Panjang: <span className="cipher-num">{qrisDraft.length}</span>
              </div>

              <Button
                className="h-10 w-full rounded-[6px] bg-[#FFAA01] text-[#0F1432] hover:bg-[#E59900]"
                onClick={onSave}
                disabled={saveBusy}
              >
                {saveBusy ? "Menyimpan…" : "Simpan QRIS statis"}
              </Button>
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E8E8EC] bg-white p-4 md:p-5">
            <div className="text-sm font-bold text-[#0F1432]">Preview QRIS dinamis</div>
            <div className="mt-1 text-xs text-[#6B6B6B]">Gunakan nominal uji (admin-only)</div>

            <div className="mt-4 space-y-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#6B6B6B]">Nominal uji coba</div>
                <Input type="number" value={previewNominal} onChange={(e) => setPreviewNominal(e.target.value)} className="h-11 rounded-[6px] border-[#E8E8EC]" />
              </div>
              <Button
                variant="outline"
                className="h-10 w-full rounded-[6px] border-[#E8E8EC] bg-transparent text-[#0F1432] hover:bg-[#FAFAFA]"
                onClick={onPreview}
                disabled={previewBusy}
              >
                {previewBusy ? "Memproses…" : "Preview QR"}
              </Button>
            </div>

            <div className="mt-4">
              <QrisPreview amount={toNumberOrZero(previewNominal)} dataUrl={preview?.dataUrl} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
