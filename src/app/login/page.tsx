"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { apiLoginMember } from "@/lib/api-client";
import { LabeledInput } from "@/components/app/forms/LabeledInput";
import { PasswordInput } from "@/components/app/forms/PasswordInput";
import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const router = useRouter();
  const [next] = React.useState<string>(() => {
    if (typeof window === "undefined") return "/dashboard";
    const sp = new URLSearchParams(window.location.search);
    return sp.get("next") ?? "/dashboard";
  });

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [errorEmail, setErrorEmail] = React.useState<string | null>(null);
  const [globalError, setGlobalError] = React.useState<string | null>(null);

  function validate() {
    let ok = true;
    if (!email.trim()) {
      setErrorEmail("Email wajib diisi");
      ok = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setErrorEmail("Format email tidak valid");
      ok = false;
    } else {
      setErrorEmail(null);
    }
    if (!password) {
      setGlobalError("Password wajib diisi");
      ok = false;
    }
    return ok;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGlobalError(null);
    if (!validate()) return;
    try {
      setBusy(true);
      const res = await apiLoginMember(email.trim(), password);
      if (!res.ok) {
        setGlobalError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Login berhasil");
      router.replace(res.data.role === "admin" ? "/dashboard/admin" : next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">KasKelas</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900">Masuk</h1>
          <p className="mt-2 text-sm text-slate-500">Kelola dan pantau kas kelas dengan mudah.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <form className="space-y-4" onSubmit={onSubmit}>
            <LabeledInput
              id="email"
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errorEmail}
              autoComplete="email"
            />

            <PasswordInput id="password" value={password} onChange={setPassword} />

            {globalError ? (
              <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
                {globalError}
              </div>
            ) : null}

            <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl bg-blue-600 text-white hover:bg-blue-700">
              {busy ? "Mohon tunggu…" : "Masuk"}
            </Button>
          </form>

          <div className="mt-5 text-center text-sm text-slate-500">
            Belum punya akun?{" "}
            <Link className="font-semibold text-blue-700 hover:text-blue-800" href="/register">
              Register
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
