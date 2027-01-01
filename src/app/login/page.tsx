"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { apiLoginMember } from "@/lib/api-client";
import { safeNextPath } from "@/lib/safe-next";
import { toast } from "sonner";

import { CipherLogoBlock } from "@/components/app/CipherLogoBlock";
import { LabeledInput } from "@/components/app/forms/LabeledInput";
import { PasswordInput } from "@/components/app/forms/PasswordInput";

import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const router = useRouter();
  const [next] = React.useState<string>(() => {
    if (typeof window === "undefined") return "/dashboard";
    const sp = new URLSearchParams(window.location.search);
    return safeNextPath(sp.get("next"));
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
      if (res.data.mustChangePassword) {
        router.replace("/force-password-change");
        return;
      }
      router.replace(res.data.role === "admin" ? "/dashboard/admin" : next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="flex items-center gap-3">
        <CipherLogoBlock />
        <div>
          <div className="text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>Login</div>
          <div className="mt-1 text-sm text-muted-foreground">Masukkan email dan password</div>
        </div>
      </div>

      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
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
          <div role="alert" className="rounded-[6px] border border-destructive/30 bg-destructive/5 p-3 text-xs font-semibold break-words text-destructive">
            {globalError}
          </div>
        ) : null}

        <Button type="submit" disabled={busy} className="h-11 w-full rounded-[6px] bg-accent text-primary hover:bg-accent/90">
          {busy ? "Mohon tunggu…" : "Masuk"}
        </Button>

        <div className="text-center text-sm text-muted-foreground">
          Belum punya akun?{" "}
          <a className="font-semibold text-primary underline underline-offset-4" href="/register">
            Register
          </a>
        </div>
      </form>
    </div>
  );
}
