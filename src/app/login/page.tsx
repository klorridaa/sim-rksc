"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { apiLoginMember } from "@/lib/api-client";
import { toast } from "sonner";

import { CipherLogoBlock } from "@/components/app/CipherLogoBlock";
import { LabeledInput } from "@/components/app/forms/LabeledInput";
import { PinInput } from "@/components/app/forms/PinInput";

import { Button } from "@/components/ui/button";

export default function LoginPage() {
  const router = useRouter();
  const [next] = React.useState<string>(() => {
    if (typeof window === "undefined") return "/dashboard";
    const sp = new URLSearchParams(window.location.search);
    return sp.get("next") ?? "/dashboard";
  });

  const [nim, setNim] = React.useState("");
  const [pin, setPin] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [errorNim, setErrorNim] = React.useState<string | null>(null);
  const [errorPin, setErrorPin] = React.useState<string | null>(null);
  const [globalError, setGlobalError] = React.useState<string | null>(null);

  function validate() {
    let ok = true;
    if (!nim.trim()) {
      setErrorNim("NIM wajib diisi");
      ok = false;
    } else if (!/^\d{9,}$/.test(nim.trim())) {
      setErrorNim("NIM harus angka (min 9 digit)");
      ok = false;
    } else {
      setErrorNim(null);
    }

    if (!pin.trim()) {
      setErrorPin("PIN wajib diisi");
      ok = false;
    } else if (!/^\d{4,6}$/.test(pin.trim())) {
      setErrorPin("PIN minimal 4 digit");
      ok = false;
    } else {
      setErrorPin(null);
    }

    if (!ok) return false;
    return true;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGlobalError(null);
    if (!validate()) return;

    try {
      setBusy(true);
      const res = await apiLoginMember(nim.trim(), pin.trim());
      if (!res.ok) {
        setGlobalError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Login berhasil");
      router.replace(res.data.role === "admin" ? "/admin" : next);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[420px] p-6">
      <div className="flex items-center gap-3">
        <CipherLogoBlock />
        <div>
          <div className="cipher-h text-lg text-[#FFAA01]">Login</div>
          <div className="text-xs font-semibold text-[#6B6B7F] cipher-sub">Masukkan NIM dan PIN</div>
        </div>
      </div>

      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <LabeledInput
          id="nim"
          label="NIM"
          value={nim}
          onChange={(e) => setNim(e.target.value)}
          error={errorNim}
        />

        <PinInput id="pin" value={pin} onChange={(v) => setPin(v)} error={errorPin} />

        {globalError ? (
          <div className="rounded-xl border border-[#FF0020]/30 bg-[#FF0020]/10 p-3 text-xs font-semibold text-[#FF0020]">
            {globalError}
          </div>
        ) : null}

        <Button type="submit" disabled={busy} className="h-11 w-full bg-[#FFAA01] text-[#0F1432] hover:bg-[#FFAA01]/90">
          {busy ? "Mohon tunggu…" : "Masuk"}
        </Button>

        <div className="text-center text-xs font-semibold text-[#6B6B7F]">
          Belum punya akun?{" "}
          <a className="underline underline-offset-4" href="/register">
            Register
          </a>
        </div>
      </form>
    </div>
  );
}
