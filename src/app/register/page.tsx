"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { apiRegisterMember } from "@/lib/api-client";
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
    if (msg) { setGlobalError(msg); toast.error(msg); return; }
    try {
      setBusy(true);
      const res = await apiRegisterMember({ namaLengkap: namaLengkap.trim(), email: email.trim(), password, confirmPassword });
      if (!res.ok) { setGlobalError(res.error); toast.error(res.error); return; }
      setSubmitted(true);
      toast.success("Pendaftaran terkirim");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">KasKelas</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">{submitted ? "Pendaftaran" : "Buat Akun"}</h1>
          <p className="mt-2 text-sm text-slate-500">{submitted ? "Akunmu sedang menunggu persetujuan admin." : "Daftar untuk mulai ikut kas kelas."}</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {submitted ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">Status: pending</div>
                  <div className="mt-1 text-sm text-slate-500">Akun aktif setelah admin menyetujui.</div>
                </div>
                <StatusBadge status="pending" />
              </div>
              <p className="text-sm text-slate-500">Setelah disetujui, kamu bisa login dan mulai pembayaran QRIS.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Button className="h-11 rounded-xl bg-blue-600 text-white hover:bg-blue-700" onClick={() => router.replace("/login")}>Kembali ke Login</Button>
                <Button variant="outline" className="h-11 rounded-xl border-slate-200 bg-white text-slate-700 hover:bg-slate-50" onClick={() => setSubmitted(false)}>Daftar lagi</Button>
              </div>
            </div>
          ) : (
            <form className="space-y-4" onSubmit={onSubmit}>
              <LabeledInput id="nama" label="Nama Lengkap" value={namaLengkap} onChange={(e) => setNamaLengkap(e.target.value)} autoComplete="name" />
              <LabeledInput id="email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
              <PasswordInput id="password" label="Password (min 8 karakter)" value={password} onChange={setPassword} autoComplete="new-password" />
              <PasswordInput id="confirm-password" label="Konfirmasi Password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" />

              {globalError ? (
                <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">{globalError}</div>
              ) : null}

              <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl bg-blue-600 text-white hover:bg-blue-700">
                {busy ? "Mohon tunggu…" : "Kirim Pendaftaran"}
              </Button>

              <div className="text-center text-sm text-slate-500">
                Sudah punya akun? <Link className="font-semibold text-blue-700 hover:text-blue-800" href="/login">Login</Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
