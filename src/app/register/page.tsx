"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { apiRegisterMember } from "@/lib/api-client";
import { toast } from "sonner";

import { CipherLogoBlock } from "@/components/app/CipherLogoBlock";
import { LabeledInput } from "@/components/app/forms/LabeledInput";
import { PinInput } from "@/components/app/forms/PinInput";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/StatusBadge";

export default function RegisterPage() {
  const router = useRouter();

  const [nim, setNim] = React.useState("");
  const [namaLengkap, setNamaLengkap] = React.useState("");
  const [pin, setPin] = React.useState("");
  const [konfirmasiPin, setKonfirmasiPin] = React.useState("");

  const [busy, setBusy] = React.useState(false);
  const [globalError, setGlobalError] = React.useState<string | null>(null);

  const [submitted, setSubmitted] = React.useState(false);

  function validate() {
    if (!nim.trim()) return "NIM wajib diisi";
    if (!/^\d{9,}$/.test(nim.trim())) return "NIM harus angka (min 9 digit)";
    if (!namaLengkap.trim()) return "Nama wajib diisi";
    if (!pin.trim()) return "PIN wajib diisi";
    if (!/^\d{4,6}$/.test(pin.trim())) return "PIN minimal 4 digit";
    if (pin.trim() !== konfirmasiPin.trim()) return "Konfirmasi PIN tidak sama";
    return null;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGlobalError(null);
    const msg = validate();
    if (msg) {
      setGlobalError(msg);
      toast.error(msg);
      return;
    }

    try {
      setBusy(true);
      const res = await apiRegisterMember({ nim: nim.trim(), namaLengkap: namaLengkap.trim(), pin: pin.trim() });
      if (!res.ok) {
        setGlobalError(res.error);
        toast.error(res.error);
        return;
      }
      setSubmitted(true);
      toast.success("Pendaftaran terkirim");
    } finally {
      setBusy(false);
    }
  }

  if (submitted) {
    return (
      <div className="mx-auto w-full max-w-[520px] p-6">
        <div className="flex items-center gap-3">
          <CipherLogoBlock />
          <div>
            <div className="cipher-h text-lg text-[#FFAA01]">Pendaftaran</div>
            <div className="text-xs font-semibold text-[#6B6B7F]">Menunggu persetujuan admin</div>
          </div>
        </div>

        <div className="mt-6 rounded-2xl border bg-white p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-bold text-[#0F1432]">Status: pending</div>
              <div className="mt-1 text-xs font-semibold text-[#6B6B7F]">Anggota akan aktif setelah admin menyetujui.</div>
            </div>
            <StatusBadge status="pending" />
          </div>

          <div className="mt-4 text-xs font-semibold text-[#6B6B7F]">
            Setelah disetujui, kamu bisa login dan mulai pembayaran QRIS.
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Button
              className="h-11 bg-[#FFAA01] text-[#0F1432] hover:bg-[#FFAA01]/90"
              onClick={() => router.replace("/login")}
            >
              Kembali ke Login
            </Button>
            <Button
              variant="outline"
              className="h-11 border-[#0F1432]/20"
              onClick={() => {
                setSubmitted(false);
              }}
            >
              Daftar lagi
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[520px] p-6">
      <div className="flex items-center gap-3">
        <CipherLogoBlock />
        <div>
          <div className="cipher-h text-lg text-[#FFAA01]">Register</div>
          <div className="text-xs font-semibold text-[#6B6B7F] cipher-sub">Buat akun baru</div>
        </div>
      </div>

      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <LabeledInput
          id="nim"
          label="NIM"
          value={nim}
          onChange={(e) => setNim(e.target.value)}
          error={null}
        />

        <LabeledInput
          id="nama"
          label="Nama Lengkap"
          value={namaLengkap}
          onChange={(e) => setNamaLengkap(e.target.value)}
          error={null}
        />

        <PinInput id="pin" value={pin} onChange={(v) => setPin(v)} error={null} />
        <PinInput id="konfirmasi-pin" value={konfirmasiPin} onChange={(v) => setKonfirmasiPin(v)} error={null} />

        {globalError ? (
          <div className="rounded-xl border border-[#FF0020]/30 bg-[#FF0020]/10 p-3 text-xs font-semibold text-[#FF0020]">
            {globalError}
          </div>
        ) : null}

        <Button type="submit" disabled={busy} className="h-11 w-full bg-[#FFAA01] text-[#0F1432] hover:bg-[#FFAA01]/90">
          {busy ? "Mohon tunggu…" : "Kirim Pendaftaran"}
        </Button>

        <div className="text-center text-xs font-semibold text-[#6B6B7F]">
          Sudah punya akun?{" "}
          <a className="underline underline-offset-4" href="/login">
            Login
          </a>
        </div>
      </form>
    </div>
  );
}
