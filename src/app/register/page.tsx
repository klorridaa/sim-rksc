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
            <div className="text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>Pendaftaran</div>
            <div className="mt-1 text-sm text-muted-foreground">Menunggu persetujuan admin</div>
          </div>
        </div>

        <div className="mt-8 rounded-[12px] border border-border bg-white p-5">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-bold text-primary">Status: pending</div>
              <div className="mt-1 text-sm text-muted-foreground">Anggota akan aktif setelah admin menyetujui.</div>
            </div>
            <StatusBadge status="pending" />
          </div>

          <div className="mt-4 text-sm text-muted-foreground">
            Setelah disetujui, kamu bisa login dan mulai pembayaran QRIS.
          </div>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Button
              className="h-11 rounded-[6px] bg-accent text-primary hover:bg-accent/90"
              onClick={() => router.replace("/login")}
            >
              Kembali ke Login
            </Button>
            <Button
              variant="outline"
              className="h-11 rounded-[6px] border-border bg-transparent text-primary hover:bg-muted"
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
          <div className="text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>Register</div>
          <div className="mt-1 text-sm text-muted-foreground">Buat akun baru</div>
        </div>
      </div>

      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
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
          <div role="alert" className="rounded-[6px] border border-destructive/30 bg-destructive/5 p-3 text-xs font-semibold break-words text-destructive">
            {globalError}
          </div>
        ) : null}

        <Button type="submit" disabled={busy} className="h-11 w-full rounded-[6px] bg-accent text-primary hover:bg-accent/90">
          {busy ? "Mohon tunggu…" : "Kirim Pendaftaran"}
        </Button>

        <div className="text-center text-sm text-muted-foreground">
          Sudah punya akun?{" "}
          <a className="font-semibold text-primary underline underline-offset-4" href="/login">
            Login
          </a>
        </div>
      </form>
    </div>
  );
}
