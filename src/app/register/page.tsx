"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { apiRegisterMember } from "@/lib/api-client";
import { toast } from "sonner";

import { CipherLogoBlock } from "@/components/app/CipherLogoBlock";
import { LabeledInput } from "@/components/app/forms/LabeledInput";
import { PasswordInput } from "@/components/app/forms/PasswordInput";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app/StatusBadge";

export default function RegisterPage() {
  const router = useRouter();

  const [namaLengkap, setNamaLengkap] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const [busy, setBusy] = React.useState(false);
  const [globalError, setGlobalError] = React.useState<string | null>(null);

  const [submitted, setSubmitted] = React.useState(false);

  function validate() {
    if (!namaLengkap.trim()) return "Nama wajib diisi";
    if (!email.trim()) return "Email wajib diisi";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return "Format email tidak valid";
    if (password.length < 8) return "Password minimal 8 karakter";
    if (password !== confirmPassword) return "Konfirmasi password tidak sama";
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
      const res = await apiRegisterMember({
        namaLengkap: namaLengkap.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      });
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
      <div className="mx-auto w-full max-w-[520px]">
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
    <div className="mx-auto w-full max-w-[520px]">
      <div className="flex items-center gap-3">
        <CipherLogoBlock />
        <div>
          <div className="cipher-h text-lg text-[#FFAA01]">Register</div>
          <div className="text-xs font-semibold text-[#6B6B7F] cipher-sub">Buat akun baru</div>
        </div>
      </div>

      <form className="mt-5 space-y-3.5" onSubmit={onSubmit}>
        <LabeledInput
          id="nama"
          label="Nama Lengkap"
          value={namaLengkap}
          onChange={(e) => setNamaLengkap(e.target.value)}
          autoComplete="name"
        />

        <LabeledInput
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />

        <PasswordInput
          id="password"
          label="Password (min 8 karakter)"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
        />
        <PasswordInput
          id="confirm-password"
          label="Konfirmasi Password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          autoComplete="new-password"
        />

        {globalError ? (
          <div role="alert" className="rounded-xl border border-[#FF0020]/30 bg-[#FF0020]/10 p-3 text-xs font-semibold break-words text-[#FF0020]">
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
