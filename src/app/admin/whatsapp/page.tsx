"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

import { apiAdminGetSettings, apiAdminUpdateSettings } from "@/lib/api-client";
import type { SheetSettings } from "@/lib/sheets-contract";

function digitsOnly(s: string) {
  return String(s || "").replace(/\D/g, "");
}

type WaEntry = { nomor: string; label?: string; isActive?: boolean };

function safeParseWaNumbers(raw: string): WaEntry[] {
  try {
    const arr = JSON.parse(raw || "[]");
    if (!Array.isArray(arr)) return [];
    return arr
      .map((x) => {
        if (typeof x === "string") return { nomor: digitsOnly(x) };
        if (x && typeof x === "object") {
          const obj = x as Record<string, unknown>;
          const nomor = digitsOnly(String(obj.nomor ?? ""));
          const label = obj.label ? String(obj.label) : undefined;
          const isActive = Boolean(obj.isActive);
          return { nomor, label, isActive };
        }
        return { nomor: "" };
      })
      .filter((e) => e.nomor.length > 0);
  } catch {
    return [];
  }
}

export default function AdminWhatsappPage() {
  return (
    <AuthGate role="admin">
      <AdminWhatsappInner />
    </AuthGate>
  );
}

function AdminWhatsappInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [settings, setSettings] = React.useState<SheetSettings | null>(null);

  const [entries, setEntries] = React.useState<WaEntry[]>([]);
  const [activeIndex, setActiveIndex] = React.useState(0);

  const [saveBusy, setSaveBusy] = React.useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiAdminGetSettings();
      if (!res.ok) throw new Error(res.error);
      setSettings(res.data);
      const list = safeParseWaNumbers(res.data.wa_numbers_json);
      let idx = 0;
      const activeDigits = digitsOnly(res.data.wa_aktif);
      const found = list.findIndex((e) => digitsOnly(e.nomor) === activeDigits);
      if (found >= 0) idx = found;
      setEntries(list.slice(0, 3));
      setActiveIndex(list.length ? idx : 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat settings");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  function ensureLen(n: number) {
    const next = [...entries];
    while (next.length < n) next.push({ nomor: "", label: "" });
    return next;
  }

  const displayEntries = ensureLen(3);

  async function onSave() {
    if (!settings) return;

    const normalized = displayEntries
      .map((e) => ({ ...e, nomor: digitsOnly(e.nomor) }))
      .filter((e) => e.nomor.length > 0)
      .slice(0, 3);

    if (!normalized.length) {
      toast.error("Minimal 1 nomor WA wajib");
      return;
    }

    const idx = Math.min(Math.max(activeIndex, 0), normalized.length - 1);
    const activeNomor = normalized[idx].nomor;

    const payloadEntries = normalized.map((e, i) => ({ ...e, isActive: i === idx }));

    try {
      setSaveBusy(true);
      const res = await apiAdminUpdateSettings({
        wa_aktif: activeNomor,
        wa_numbers_json: JSON.stringify(payloadEntries),
      });
      if (!res.ok) throw new Error(res.error);
      toast.success("Nomor WhatsApp tersimpan");
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan");
    } finally {
      setSaveBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="cipher-card p-4 md:p-5">
        <div>
          <div className="cipher-title uppercase">Kelola WhatsApp</div>
          <div className="mt-1 cipher-sub">Maksimal 3 nomor. Pilih 1 sebagai aktif/utama.</div>
        </div>
      </div>

      {loading || !settings ? (
        <div className="cipher-card p-4 md:p-5">Memuat…</div>
      ) : error ? (
        <div className="cipher-card p-4 text-sm font-semibold text-[#FF0020]">{error}</div>
      ) : (
        <div className="cipher-card p-4 md:p-5">
          <div className="cipher-title uppercase">Kelola WhatsApp</div>
          <div className="mt-1 cipher-sub">Maksimal 3 nomor. Pilih 1 sebagai aktif/utama.</div>
          <div className="grid gap-3 md:grid-cols-3">
            {displayEntries.map((e, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border bg-[#F6F6FB] p-4">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-bold text-[#0F1432]">Nomor {idx + 1}</div>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#6B6B7F]">
                    <input
                      type="radio"
                      checked={activeIndex === idx}
                      onChange={() => setActiveIndex(idx)}
                    />
                    Aktif
                  </label>
                </div>

                <Input
                  value={e.nomor}
                  onChange={(ev) =>
                    setEntries(() => {
                      const next = ensureLen(3);
                      next[idx] = { ...next[idx], nomor: ev.target.value };
                      return next.slice(0, 3);
                    })
                  }
                  placeholder="6281234567890"
                />
              </div>
            ))}
          </div>

          <div className="mt-5 flex items-center justify-end">
            <Button className="h-10 w-full bg-[#FFAA01] text-[#0F1432] hover:bg-[#FFAA01]/90 sm:w-auto" onClick={onSave} disabled={saveBusy}>
              {saveBusy ? "Menyimpan…" : "Simpan"}
            </Button>
          </div>

          <div className="mt-3 text-xs font-semibold text-[#6B6B7F]">
            Nomor aktif dipakai untuk pengiriman WhatsApp anggota.
          </div>
        </div>
      )}
    </div>
  );
}
