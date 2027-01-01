"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { PaymentDrawer } from "@/components/app/PaymentDrawer";
import { StatusBadge } from "@/components/app/StatusBadge";
import { Button } from "@/components/ui/button";
import { digitsOnly, useMemberPaymentPanel } from "@/components/app/useMemberPaymentPanel";

export default function BayarKasPage() {
  return (
    <AuthGate>
      <BayarInner />
    </AuthGate>
  );
}

function BayarInner() {
  const { loading, error, me, activeBill, arrearsBill, payBill, bills, memberName, waNumber, qrisOpen, qrisBusy, qrisDataUrl, openQrisFor, submitKonfirmasi } = useMemberPaymentPanel();

  const status = activeBill?.status ?? "belum_bayar";
  const nominal = activeBill?.nominal ?? 0;
  const kodeKonfirmasi = String(activeBill?.kodeKonfirmasi ?? "").trim();
  const alreadyVerified = status === "menunggu_verifikasi" || status === "lunas";
  const waLink = React.useMemo(() => {
    const digits = digitsOnly(waNumber);
    if (!digits) return "";
    const nimVal = String(me?.nim ?? "").trim();
    const kode = (kodeKonfirmasi || activeBill?.kodeKonfirmasi || "-").trim().toUpperCase() || "-";
    const rows: Array<[string, string]> = [
      ["Nama", memberName],
      ...(nimVal ? ([["NIM", nimVal]] as Array<[string, string]>) : []),
      ["Nominal", `Rp${Number(nominal || 0).toLocaleString("id-ID")}`],
      ["Kode", `\`${kode}\``],
      ["Status", status === "lunas" ? "LUNAS" : "MENUNGGU VERIFIKASI"],
    ];
    const w = Math.max(...rows.map(([k]) => k.length));
    const detail = rows.map(([k, v]) => `*${k}*${" ".repeat(w - k.length)} : ${v}`).join("\n");
    const text = [
      "Halo Bendahara, aku udah bayar kas ya 🙂‍↕️",
      "",
      "```",
      detail,
      "```",
      "",
      "Tolong diverifikasi ya, makasiee!",
    ].join("\n");
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
  }, [waNumber, me?.nim, kodeKonfirmasi, activeBill?.kodeKonfirmasi, memberName, nominal, status]);

  if (loading) return <div className="rounded-none border border-border bg-white p-4 text-sm text-muted-foreground">Memuat data pembayaran...</div>;

  const history = [...bills].sort((a, b) => String(b.periode?.label ?? "").localeCompare(String(a.periode?.label ?? "")));

  return (
    <div className="space-y-6 pb-32 lg:pb-10">
      {error ? <div className="rounded-none border border-destructive/20 bg-destructive/5 p-4 text-sm font-semibold text-destructive">{error}</div> : null}
      <div>
        <div className="flex items-center gap-3">
          <span className="h-7 w-1 rounded-none bg-accent" aria-hidden="true" />
          <h1 className="cipher-title text-2xl font-bold tracking-[-0.03em] text-primary sm:text-[28px]">Bayar Kas</h1>
        </div>
        <p className="cipher-sub mt-2 pl-4 text-sm text-muted-foreground">Bayar tagihan kas kelas dan kirim bukti verifikasi.</p>
      </div>

      <div className="rounded-none border border-border bg-white p-4 md:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tagihan Kas Anda</div>
            <div className="mt-2 text-2xl font-bold text-primary cipher-num">Rp {nominal.toLocaleString("id-ID")}</div>
          </div>
          <StatusBadge status={status} className="shrink-0" />
        </div>

        <div className="mt-4 space-y-3">
          <div className="rounded-none border border-border bg-muted p-3">
            <div className="text-xs font-semibold text-muted-foreground">Kode Konfirmasi</div>
            <div className="mt-1 cipher-num text-lg font-bold tracking-[0.3em] text-primary">{kodeKonfirmasi ? kodeKonfirmasi.toUpperCase() : "-"}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">Kode muncul/setelah klaim untuk verifikasi admin.</div>
          </div>

          {alreadyVerified ? (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-muted-foreground">Kirim bukti ke WhatsApp admin</div>
              <div>
                <a href={waLink || undefined} target="_blank" rel="noreferrer" aria-disabled={!waLink} className="block">
                  <Button className="h-10 w-full rounded-none bg-accent font-semibold text-primary hover:bg-accent/90 sm:w-auto sm:px-6" disabled={!waLink}>Kirim Bukti via WhatsApp</Button>
                </a>
              </div>
            </div>
          ) : (
            <div>
              <div className="text-sm text-muted-foreground">Tampilkan QRIS, lalu klik &quot;Sudah Bayar / Klaim&quot; untuk dapat kode konfirmasi.</div>
              <div className="mt-3">
                <Button className="h-10 w-full rounded-none bg-accent text-primary hover:bg-accent/90 sm:w-auto sm:px-6" onClick={() => void openQrisFor(activeBill)} disabled={qrisBusy || !activeBill || nominal <= 0}>
                  {qrisBusy ? "Menyiapkan QRIS…" : "Tampilkan QRIS"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {arrearsBill ? (
        <div className="rounded-none border border-border bg-white p-4 md:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tunggakan</div>
              <div className="mt-2 text-2xl font-bold text-primary cipher-num">Rp {Number(arrearsBill.nominal ?? 0).toLocaleString("id-ID")}</div>
            </div>
            <StatusBadge status={arrearsBill.status} className="shrink-0" />
          </div>
          <div className="mt-3">
            <Button className="h-10 w-full rounded-none bg-accent text-primary hover:bg-accent/90 sm:w-auto sm:px-6" onClick={() => void openQrisFor(arrearsBill)} disabled={qrisBusy || Number(arrearsBill.nominal ?? 0) <= 0}>
              {qrisBusy ? "Menyiapkan QRIS…" : "Tampilkan QRIS Tunggakan"}
            </Button>
          </div>
        </div>
      ) : null}

      <div className="rounded-none border border-border bg-white p-4 md:p-5">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Riwayat Pembayaran Saya</div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-muted text-[11px] font-bold uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5 text-left">Tanggal</th>
                <th className="px-3 py-2.5 text-right">Nominal</th>
                <th className="px-3 py-2.5 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0 ? (
                <tr><td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">Belum ada riwayat pembayaran.</td></tr>
              ) : (
                history.map((b) => (
                  <tr key={b.id} className="border-b border-border">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-primary">{b.waktuKlaimISO ? new Date(b.waktuKlaimISO).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "-"}</div>
                    </td>
                    <td className="cipher-num px-3 py-2.5 text-right font-bold text-primary">Rp {Number(b.nominal ?? 0).toLocaleString("id-ID")}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={b.status} /></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {qrisOpen && payBill ? (
        <PaymentDrawer nominal={payBill.nominal ?? 0} memberName={memberName} nim={me?.nim ?? ""} status={payBill.status ?? "belum_bayar"} waNumber={waNumber} qrisDataUrl={qrisDataUrl} onSubmitKonfirmasi={submitKonfirmasi} />
      ) : null}
    </div>
  );
}
