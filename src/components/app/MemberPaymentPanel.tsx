"use client";

import * as React from "react";
import { StatusBadge } from "@/components/app/StatusBadge";
import { PaymentDrawer } from "@/components/app/PaymentDrawer";
import { Button } from "@/components/ui/button";
import type { Bill } from "@/lib/app-types";
import { buildWaLink, formatPeriodeLabel, useMemberPaymentPanel } from "@/components/app/useMemberPaymentPanel";

export function MemberPaymentPanel() {
  const { loading, error, me, activeBill, arrearsBill, payBill, memberName, waNumber, qrisOpen, qrisBusy, qrisDataUrl, openQrisFor, submitKonfirmasi } = useMemberPaymentPanel();

  if (loading) return null;
  if (error) return <div className="cipher-card p-5 text-sm font-semibold text-destructive">{error}</div>;

  const status: Bill["status"] = activeBill?.status ?? "belum_bayar";
  const nominal = activeBill?.nominal ?? 0;
  const periodeText = formatPeriodeLabel(activeBill?.periode?.label);
  const kodeKonfirmasi = String(activeBill?.kodeKonfirmasi ?? "").trim();
  const alreadyVerified = status === "menunggu_verifikasi" || status === "lunas";
  const waLink = buildWaLink({ waNumber, memberName, email: me?.email ?? "", nominal, kodeKonfirmasi });

  // Tampilan bersih: sembunyikan bila periode aktif lunas & tidak ada tunggakan.
  if (status === "lunas" && !arrearsBill) return null;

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
                <a href={waLink} target="_blank" rel="noreferrer" aria-disabled={!waLink}>
                  <Button className="h-10 w-full rounded-[6px] bg-accent font-semibold text-primary hover:bg-accent/90" disabled={!waLink}>Kirim Bukti via WhatsApp</Button>
                </a>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <div className="text-sm text-muted-foreground">Klik untuk menampilkan QRIS lalu mulai klaim.</div>
            <div className="mt-3">
              <Button className="h-10 w-full rounded-[6px] bg-accent text-primary hover:bg-accent/90 sm:w-auto sm:px-6" onClick={() => void openQrisFor(activeBill)} disabled={qrisBusy || !activeBill || nominal <= 0}>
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
              <div className="mt-2 text-2xl font-bold text-primary cipher-num">Rp {Number(arrearsBill.nominal ?? 0).toLocaleString("id-ID")}</div>
              <div className="mt-1 text-sm text-muted-foreground">Periode: {formatPeriodeLabel(arrearsBill.periode?.label)}</div>
            </div>
            <StatusBadge status={arrearsBill.status} className="shrink-0" />
          </div>
          <div className="mt-4">
            <div className="text-sm text-muted-foreground">Lunasi tunggakan periode lalu agar kas kamu kembali tertib.</div>
            <div className="mt-3">
              <Button className="h-10 w-full rounded-[6px] bg-accent text-primary hover:bg-accent/90 sm:w-auto sm:px-6" onClick={() => void openQrisFor(arrearsBill)} disabled={qrisBusy || Number(arrearsBill.nominal ?? 0) <= 0}>
                {qrisBusy ? "Menyiapkan QRIS…" : "Tampilkan QRIS Tunggakan"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {qrisOpen && payBill ? (
        <PaymentDrawer nominal={payBill.nominal ?? 0} memberName={memberName} email={me?.email ?? ""} status={payBill.status ?? "belum_bayar"} waNumber={waNumber} qrisDataUrl={qrisDataUrl} onSubmitKonfirmasi={submitKonfirmasi} />
      ) : null}
    </div>
  );
}
