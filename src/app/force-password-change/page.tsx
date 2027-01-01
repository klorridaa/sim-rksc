"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { apiFetch } from "@/lib/api-http";
import { CipherLogoBlock } from "@/components/app/CipherLogoBlock";
import { PasswordInput } from "@/components/app/forms/PasswordInput";
import { Button } from "@/components/ui/button";

export default function ForcePasswordChangePage() {
  const router = useRouter();
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password minimal 8 karakter");
      return;
    }
    if (password !== confirm) {
      setError("Konfirmasi password tidak sama");
      return;
    }
    try {
      setBusy(true);
      const res = await apiFetch<{ changed: boolean }>("/api/auth/change-password", {
        method: "POST",
        body: { password, confirmPassword: confirm },
      });
      if (!res.ok) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success("Password berhasil diganti");
      router.replace("/dashboard");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[420px]">
      <div className="flex items-center gap-3">
        <CipherLogoBlock />
        <div>
          <div className="text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>
            Ganti Password
          </div>
          <div className="mt-1 text-sm text-muted-foreground">Password sementara harus diganti sebelum lanjut.</div>
        </div>
      </div>

      <form className="mt-8 space-y-4" onSubmit={onSubmit}>
        <PasswordInput id="new-password" label="Password baru" value={password} onChange={setPassword} autoComplete="new-password" />
        <PasswordInput id="confirm-password" label="Konfirmasi password" value={confirm} onChange={setConfirm} autoComplete="new-password" />

        {error ? (
          <div role="alert" className="rounded-[6px] border border-destructive/30 bg-destructive/5 p-3 text-xs font-semibold break-words text-destructive">
            {error}
          </div>
        ) : null}

        <Button type="submit" disabled={busy} className="h-11 w-full rounded-[6px] bg-accent text-primary hover:bg-accent/90">
          {busy ? "Mohon tunggu…" : "Simpan password"}
        </Button>
      </form>
    </div>
  );
}
