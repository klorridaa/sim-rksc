"use client";

import * as React from "react";

import { StatusBadge } from "@/components/app/StatusBadge";
import { PaymentDrawer } from "@/components/app/PaymentDrawer";

import {
  apiClaimBill,
  apiGenerateQris,
  apiGetDashboard,
  apiGetMe,
  type ClaimResponse,
  type MeResponse,
} from "@/lib/api-client";
import type { Bill } from "@/lib/app-types";

import { Button } from "@/components/ui/button";

import { formatPeriodeLabel as formatPeriodeLabelHuman, getPeriodeKodeIni } from "@/lib/period";

function digitsOnly(s: string) {
  return String(s || "").replace(/\D/g, "");
}

function formatPeriodeLabel(raw?: string) {
  const s = String(raw ?? "").trim();
  if (!s) return "-";
  return formatPeriodeLabelHuman(s);
}

function buildWaLink({
  waNumber,
  memberName,
  email,
  nominal,
  kodeKonfirmasi,
}: {
  waNumber: string;
  memberName: string;
  email: string;
  nominal: number;
  kodeKonfirmasi: string;
}) {
  const digits = digitsOnly(waNumber);
  const finalKode = kodeKonfirmasi.trim().toUpperCase() || "(tersedia di sistem)";
  const text = encodeURIComponent(
    [
      "Halo Bendahara, saya telah melakukan pembayaran kas dengan rincian berikut:",
      "",
      `• *Nama:* ${memberName}`,
      `• *Email:* ${email}`,
      `• *Nominal:* Rp ${nominal.toLocaleString("id-ID")}`,
      `• *Kode Konfirmasi:* \`${finalKode}\``,
      "",
      "Bukti transfer saya lampirkan di bawah pesan ini. Mohon bantuannya untuk verifikasi. Terima kasih!",
    ].join("\n")
  );

  if (!digits) return "";
  return `https://wa.me/${digits}?text=${text}`;
}

export function MemberPaymentPanel() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [me, setMe] = React.useState<MeResponse | null>(null);
  const [activeBill, setActiveBill] = React.useState<Bill | null>(null);
  const [arrearsBill, setArrearsBill] = React.useState<Bill | null>(null);
  const [payBill, setPayBill] = React.useState<Bill | null>(null);

  const [memberName, setMemberName] = React.useState("Anggota");
  const [waNumber, setWaNumber] = React.useState("");

  const [qrisOpen, setQrisOpen] = React.useState(false);
  const [qrisBusy, setQrisBusy] = React.useState(false);
  const [qrisDataUrl, setQrisDataUrl] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      setLoading(true);
      try {
        const [meRes, dashRes] = await Promise.all([apiGetMe(), apiGetDashboard()]);
        if (!mounted) return;
        if (!meRes.ok) {
          setError(meRes.error);
          return;
        }
        if (!dashRes.ok) {
          setError(dashRes.error);
          return;
        }

        setMe(meRes.data);
        setMemberName(meRes.data.namaLengkap || "Anggota");

        if ("settings" in dashRes.data) {
          const wa = dashRes.data.settings.waNumbers.find((w) => w.isActive)?.nomor ?? "";
          setWaNumber(wa);

          const bills = dashRes.data.bills;

          // Periode aktif: pakai yang dari server, fallback hitung sendiri (WIB).
          const activeCode =
            String(dashRes.data.settings.periodeAktif || "") ||
            getPeriodeKodeIni(dashRes.data.settings.period.periodeTagihan, new Date());

          const active = bills.find((b) => String(b.periode?.label) === activeCode) ?? null;

          // Tagihan belum lunas, periode paling lama dulu.
          const unpaid = bills
            .filter((b) => b.status === "belum_bayar" || b.status === "ditolak")
            .sort((a, b) => String(a.periode?.label).localeCompare(String(b.periode?.label)));

          const currentBill = active ?? unpaid[0] ?? bills[0] ?? null;
          setActiveBill(currentBill);

          // Kalau periode aktif sudah lunas/diproses tapi masih ada tunggakan,
          // siapkan tagihan tunggakan yang bisa dilunasi lewat QRIS.
          const activeSettled =
            !active || active.status === "lunas" || active.status === "menunggu_verifikasi";
          const nextArrears =
            unpaid.find((b) => String(b.id) !== String(currentBill?.id ?? "")) ?? null;
          setArrearsBill(activeSettled ? nextArrears : null);

          setPayBill(currentBill ?? nextArrears ?? null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    run();
    return () => {
      mounted = false;
    };
  }, []);


  async function openQrisFor(bill: Bill | null) {
    if (!bill || qrisBusy) return;
    try {
      setQrisBusy(true);
      setPayBill(bill);
      setQrisDataUrl(undefined);
      const qrisRes = await apiGenerateQris({ billId: bill.id });
      if (!qrisRes.ok) throw new Error(qrisRes.error);
      setQrisDataUrl(qrisRes.data.dataUrl);
      setQrisOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyiapkan QRIS");
      setQrisOpen(false);
    } finally {
      setQrisBusy(false);
    }
  }

  const status: Bill["status"] = activeBill?.status ?? "belum_bayar";

  const nominal = activeBill?.nominal ?? 0;
  const periodeText = formatPeriodeLabel(activeBill?.periode?.label);
  const kodeKonfirmasi = String(activeBill?.kodeKonfirmasi ?? "").trim();

  const payNominal = payBill?.nominal ?? 0;
  const payStatus: Bill["status"] = payBill?.status ?? "belum_bayar";

  if (loading) return null;
  if (error) {
    return <div className="cipher-card p-5 text-sm font-semibold text-destructive">{error}</div>;
  }

  const alreadyVerified = status === "menunggu_verifikasi" || status === "lunas";

  return (
    <div className="space-y-6">
      <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tagihan Periode Aktif</div>
            <div className="mt-2 text-2xl font-bold text-primary cipher-num">Rp {nominal.toLocaleString("id-ID")}</div>
            <div className="mt-1 text-sm text-muted-foreground">Periode: {periodeText}</div>
          </div>
          <StatusBadge status={status} className="shrink-0" />
        </div>

        {alreadyVerified ? (
          <div className="mt-4 space-y-3">
            <div className="rounded-[12px] border border-border bg-muted p-3">
              <div className="text-xs font-semibold text-muted-foreground">Kode Konfirmasi</div>
              <div className="mt-1 cipher-num text-lg font-bold tracking-[0.3em] text-primary">{kodeKonfirmasi ? kodeKonfirmasi.toUpperCase() : "-"}</div>
            </div>

            <div>
              <div className="text-xs font-semibold text-muted-foreground">Kirim bukti ke WhatsApp admin</div>
              <div className="mt-2">
                {(() => {
                  const waLink = buildWaLink({
                    waNumber,
                    memberName,
                    email: me?.email ?? "",
                    nominal,
                    kodeKonfirmasi,
                  });

                  return (
                    <a href={waLink} target="_blank" rel="noreferrer" aria-disabled={!waLink}>
                      <Button
                        className="h-10 w-full rounded-[6px] bg-accent font-semibold text-primary hover:bg-accent/90"
                        disabled={!waLink}
                      >
                        Kirim Bukti via WhatsApp
                      </Button>
                    </a>
                  );
                })()}
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <div className="text-sm text-muted-foreground">Klik untuk menampilkan QRIS lalu mulai klaim.</div>
            <div className="mt-3">
              <Button
                className="h-10 w-full rounded-[6px] bg-accent text-primary hover:bg-accent/90 sm:w-auto sm:px-6"
                onClick={() => void openQrisFor(activeBill)}
                disabled={qrisBusy || !activeBill || nominal <= 0}
              >
                {qrisBusy ? "Menyiapkan QRIS…" : "Tampilkan QRIS"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {arrearsBill ? (
        <div className="rounded-[12px] border border-border bg-white p-4 md:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tunggakan</div>
              <div className="mt-2 text-2xl font-bold text-primary cipher-num">
                Rp {Number(arrearsBill.nominal ?? 0).toLocaleString("id-ID")}
              </div>
              <div className="mt-1 text-sm text-muted-foreground">
                Periode: {formatPeriodeLabel(arrearsBill.periode?.label)}
              </div>
            </div>
            <StatusBadge status={arrearsBill.status} className="shrink-0" />
          </div>

          <div className="mt-4">
            <div className="text-sm text-muted-foreground">
              Lunasi tunggakan periode lalu agar kas kamu kembali tertib.
            </div>
            <div className="mt-3">
              <Button
                className="h-10 w-full rounded-[6px] bg-accent text-primary hover:bg-accent/90 sm:w-auto sm:px-6"
                onClick={() => void openQrisFor(arrearsBill)}
                disabled={qrisBusy || Number(arrearsBill.nominal ?? 0) <= 0}
              >
                {qrisBusy ? "Menyiapkan QRIS…" : "Tampilkan QRIS Tunggakan"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {qrisOpen && payBill ? (
        <PaymentDrawer
          nominal={payNominal}
          memberName={memberName}
          email={me?.email ?? ""}
          status={payStatus}
          waNumber={waNumber}
          qrisDataUrl={qrisDataUrl}
          onSubmitKonfirmasi={async (): Promise<ClaimResponse> => {
            if (!payBill) throw new Error("Tagihan tidak ditemukan");

            const res = await apiClaimBill(payBill.id);
            if (!res.ok) throw new Error(res.error);

            if (String(res.data.bill.id) === String(activeBill?.id ?? "")) {
              setActiveBill(res.data.bill);
            }
            if (String(res.data.bill.id) === String(arrearsBill?.id ?? "")) {
              setArrearsBill(null);
            }
            setQrisOpen(false);
            setQrisDataUrl(undefined);

            return res.data;
          }}
        />
      ) : null}
    </div>
  );
}
