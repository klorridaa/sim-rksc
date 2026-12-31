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

import { formatPeriodeLabel as formatPeriodeLabelHuman } from "@/lib/period";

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

          const activeCode = String(dashRes.data.settings.periodeAktif || "");
          const active = activeCode
            ? dashRes.data.bills.find((b) => String(b.periode?.label) === activeCode)
            : null;

          setActiveBill(active ?? dashRes.data.bills[0] ?? null);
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


  async function onOpenQris() {
    if (!activeBill) return;
    if (qrisBusy) return;

    try {
      setQrisBusy(true);
      if (!qrisDataUrl) {
        const qrisRes = await apiGenerateQris({ billId: activeBill.id });
        if (!qrisRes.ok) throw new Error(qrisRes.error);
        setQrisDataUrl(qrisRes.data.dataUrl);
      }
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

  if (loading) return null;
  if (error) {
    return <div className="cipher-card p-5 text-sm font-semibold text-[#FF0020]">{error}</div>;
  }

  const alreadyVerified = status === "menunggu_verifikasi" || status === "lunas";

  return (
    <div className="space-y-6">
      <div className="cipher-card p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#6B6B7F]">Status Tagihan Periode Aktif</div>
            <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">Rp {nominal.toLocaleString("id-ID")}</div>
            <div className="mt-1 text-xs font-semibold text-[#6B6B7F] break-words">Periode: {periodeText}</div>
          </div>
          <StatusBadge status={status} className="shrink-0" />
        </div>

        {alreadyVerified ? (
          <div className="mt-4">
            <div className="space-y-3">
              <div className="rounded-xl border bg-[#F6F6FB] p-3">
                <div className="text-xs font-semibold text-[#6B6B7F]">Kode Konfirmasi</div>
                <div className="mt-1 cipher-num text-lg font-bold tracking-[0.3em] text-[#0F1432]">{kodeKonfirmasi ? kodeKonfirmasi.toUpperCase() : "-"}</div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#6B6B7F]">Kirim bukti ke WhatsApp admin</div>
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
                      <a
                        href={waLink}
                        target="_blank"
                        rel="noreferrer"
                        aria-disabled={!waLink}
                      >
                        <Button
                          className="h-10 w-full bg-[#FFAA01] text-[#0F1432] font-bold cipher-input hover:bg-[#FFAA01]/90"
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
          </div>
        ) : (
          <div className="mt-4">
            <div className="text-xs font-semibold text-[#FF0020]">Klik untuk menampilkan QRIS lalu mulai klaim.</div>
            <div className="mt-3">
              <Button
                className="h-10 w-full bg-[#FFAA01] text-[#0F1432] hover:bg-[#FFAA01]/90"
                onClick={onOpenQris}
                disabled={qrisBusy || !activeBill}
              >
                {qrisBusy ? "Menyiapkan QRIS…" : qrisOpen ? "Tampilkan QRIS" : "Tampilkan QRIS"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {qrisOpen && activeBill ? (
        <PaymentDrawer
          nominal={nominal}
          memberName={memberName}
          email={me?.email ?? ""}
          status={status}
          waNumber={waNumber}
          qrisDataUrl={qrisDataUrl}
          onSubmitKonfirmasi={async (): Promise<ClaimResponse> => {
            if (!activeBill) throw new Error("Tagihan tidak ditemukan");

            const res = await apiClaimBill(activeBill.id);
            if (!res.ok) throw new Error(res.error);

            setActiveBill(res.data.bill);
            setQrisOpen(false);
            setQrisDataUrl(undefined);

            return res.data;
          }}
        />
      ) : null}
    </div>
  );
}
