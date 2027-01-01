"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";

import { StatusBadge } from "@/components/app/StatusBadge";
import { QrisPreview } from "@/components/app/QrisPreview";
import type { ClaimResponse } from "@/lib/api-client";

type Step = 1 | 2 | 3;

export function PaymentDrawer({
  nominal,
  memberName,
  nim,
  status,
  waNumber,
  qrisDataUrl,
  onSubmitKonfirmasi,
}: {
  nominal: number;
  memberName: string;
  nim?: string;
  status: "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak";
  waNumber: string;
  qrisDataUrl?: string;
  onSubmitKonfirmasi: () => Promise<ClaimResponse>;
}) {
  const [step, setStep] = React.useState<Step>(1);
  const [kode, setKode] = React.useState("");
  const [waLink, setWaLink] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const stepToRender: Step =
    status === "menunggu_verifikasi" || status === "lunas"
      ? 3
      : status === "ditolak"
        ? 1
        : step;

  const alreadyVerified = status === "menunggu_verifikasi" || status === "lunas";

  const waText = React.useMemo(() => {
    const finalKode = kode.trim().toUpperCase() || "(tersedia di sistem)";
    const nimVal = String(nim ?? "").trim();
    const rows: Array<[string, string]> = [
      ["Nama", memberName],
      ...(nimVal ? ([["NIM", nimVal]] as Array<[string, string]>) : []),
      ["Nominal", `Rp${nominal.toLocaleString("id-ID")}`],
      ["Kode", `\`${finalKode}\``],
    ];
    const w = Math.max(...rows.map(([k]) => k.length));
    const detail = rows.map(([k, v]) => `*${k}*${" ".repeat(w - k.length)} : ${v}`).join("\n");
    return encodeURIComponent(
      [
        "Halo Bendahara, aku udah bayar kas ya 🙂‍↕️",
        "",
        "```",
        detail,
        "```",
        "",
        "Tolong diverifikasi ya, makasiee!",
      ].join("\n")
    );
  }, [kode, memberName, nim, nominal]);

  async function handleSubmitKonfirmasi() {
    setError(null);
    try {
      setBusy(true);
      const res = await onSubmitKonfirmasi();
      setKode(res.kodeKonfirmasi);
      setWaLink(res.waLink);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim klaim");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cipher-card mb-4 p-4 md:p-6" aria-label="Alur Pembayaran QRIS">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-primary">Alur Pembayaran QRIS</div>
          <div className="mt-1 text-xs text-muted-foreground break-words">
            {alreadyVerified
              ? "Status sudah masuk proses verifikasi. Lanjut ke WhatsApp untuk kirim bukti."
              : "Mulai dari Scan QRIS, lalu klaim dengan kode konfirmasi."}
          </div>
        </div>
        <StatusBadge status={status} />
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 md:items-start md:gap-6">
        <div className="space-y-3">
          <div className="rounded-none border bg-muted p-3">
            <div className="text-xs font-bold text-primary">Tagihan</div>
            <div className="mt-2 text-2xl font-black text-primary cipher-num">
              Rp {nominal.toLocaleString("id-ID")}
            </div>
            <div className="mt-1 text-xs text-muted-foreground break-words">Untuk {memberName}{nim ? ` (${nim})` : ""}</div>
          </div>

          <QrisPreview amount={nominal} dataUrl={qrisDataUrl} />
        </div>

        <div className="space-y-3">
          {stepToRender === 1 ? (
            <div className="rounded-none border p-4">
              <div className="text-sm font-semibold text-primary">Step 1 — Scan QRIS</div>
              <div className="mt-2 text-xs text-muted-foreground">
                Scan QRIS untuk melakukan transfer sesuai nominal tagihan.
              </div>
              <div className="mt-4">
                <Button
                  className="h-10 w-full bg-accent text-primary hover:bg-accent/90"
                  disabled={status === "lunas"}
                  onClick={() => {
                    setError(null);
                    setStep(2);
                  }}
                >
                  Sudah Bayar
                </Button>
              </div>
            </div>
          ) : null}

          {stepToRender === 2 ? (
            <div className="rounded-none border p-4">
              <div className="text-sm font-semibold text-primary">Step 2 — Kode Konfirmasi</div>
              <div className="mt-2 text-xs text-muted-foreground">
                Sistem akan membuat kode konfirmasi 4 karakter setelah pembayaran diklaim.
              </div>
              {error ? <div className="mt-3 text-xs font-semibold text-destructive">{error}</div> : null}
              <div className="mt-4">
                <Button
                  className="h-10 w-full bg-accent text-primary font-bold hover:bg-accent/90"
                  disabled={busy}
                  onClick={handleSubmitKonfirmasi}
                >
                  {busy ? "Memproses…" : "Bayar"}
                </Button>
              </div>
            </div>
          ) : null}

          {stepToRender === 3 ? (
            <div className="rounded-none border p-4">
              <div className="text-sm font-semibold text-primary">Step 3 — Kirim Bukti via WhatsApp</div>
              <div className="mt-2 text-xs text-muted-foreground">
                Foto bukti transfer dilampirkan manual di WhatsApp. Web tidak upload file.
              </div>
              {kode ? (
                <div className="mt-3 rounded-none border bg-muted p-3">
                  <div className="text-xs font-semibold text-muted-foreground">Kode Konfirmasi</div>
                  <div className="mt-1 cipher-num text-lg font-bold tracking-[0.3em] text-primary">{kode}</div>
                </div>
              ) : null}

              <div className="mt-4">
                <a
                  href={waLink || `https://wa.me/${waNumber}?text=${waText}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button className="h-10 w-full bg-accent text-primary font-bold cipher-input hover:bg-accent/90" disabled={!waNumber && !waLink}>
                    Kirim Bukti via WhatsApp
                  </Button>
                </a>
              </div>
            </div>
          ) : null}

          {status === "ditolak" ? (
            <div className="rounded-none border border-destructive/30 bg-destructive/10 p-4 text-sm font-semibold text-primary">
              Pembayaran ditolak. Ulangi dari Step 1.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
