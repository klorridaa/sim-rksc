"use client";

import * as React from "react";

import { StatusBadge } from "@/components/app/StatusBadge";
import { PaymentDrawer } from "@/components/app/PaymentDrawer";

import {
  apiGenerateQris,
  apiGetBillsMe,
  apiGetMe,
  apiGetSettings,
  apiClaimBill,
  type ClaimResponse,
  type MeResponse,
  type QrisResponse,
} from "@/lib/api-client";
import type { Bill } from "@/lib/app-types";

export function MemberPaymentPanel() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [me, setMe] = React.useState<MeResponse | null>(null);
  const [activeBill, setActiveBill] = React.useState<Bill | null>(null);
  const [memberName, setMemberName] = React.useState("Anggota");
  const [waNumber, setWaNumber] = React.useState("");
  const [qris, setQris] = React.useState<QrisResponse | null>(null);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      setLoading(true);
      try {
        const [meRes, billsRes, settingsRes] = await Promise.all([
          apiGetMe(),
          apiGetBillsMe(),
          apiGetSettings(),
        ]);
        if (!mounted) return;
        if (!meRes.ok) {
          setError(meRes.error);
          return;
        }
        if (!billsRes.ok) {
          setError(billsRes.error);
          return;
        }
        setMe(meRes.data);
        setMemberName(meRes.data.namaLengkap || "Anggota");
        if (settingsRes.ok) {
          setWaNumber(settingsRes.data.waNumbers.find((w) => w.isActive)?.nomor ?? "");
        }
        const bill = billsRes.data[0] ?? null;
        setActiveBill(bill);
        if (bill) {
          const qrisRes = await apiGenerateQris({ billId: bill.id });
          if (mounted && qrisRes.ok) setQris(qrisRes.data);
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

  if (loading) return null;
  if (error) {
    return <div className="cipher-card p-5 text-sm font-semibold text-[#FF0020]">{error}</div>;
  }

  const status = activeBill?.status ?? "belum_bayar";
  return (
    <div className="space-y-6">
      <div className="cipher-card p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#6B6B7F]">Status Tagihan Periode Aktif</div>
            <div className="mt-2 text-2xl font-black text-[#0F1432] cipher-num">{activeBill ? `Rp ${activeBill.nominal.toLocaleString("id-ID")}` : "-"}</div>
            <div className="mt-1 text-xs font-semibold text-[#6B6B7F]">Periode: {activeBill?.periode.label ?? "-"}</div>
          </div>
          <StatusBadge status={status} />
        </div>
      </div>

      <PaymentDrawer
        nominal={activeBill?.nominal ?? 0}
        memberName={memberName}
        email={me?.email ?? ""}
        status={status}
        waNumber={waNumber}
        qrisDataUrl={qris?.dataUrl}
        onSubmitKonfirmasi={async (): Promise<ClaimResponse> => {
          if (!activeBill) throw new Error("Tagihan tidak ditemukan");
          const res = await apiClaimBill(activeBill.id);
          if (!res.ok) throw new Error(res.error);
          return res.data;
        }}
      />
    </div>
  );
}
