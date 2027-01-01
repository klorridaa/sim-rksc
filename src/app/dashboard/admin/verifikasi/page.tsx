"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { ConfirmModal } from "@/components/app/ConfirmModal";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { apiAdminGetBills, apiAdminVerifyBill } from "@/lib/api-client";
import type { Bill } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";
import { toast } from "sonner";
import { InvoiceShareButton } from "@/components/app/InvoiceShareButton";

type VerifyAction = "approve" | "reject";

type PendingModalState = {
  open: boolean;
  billId: string;
  action: VerifyAction;
};

export default function AdminVerifikasiPage() {
  return (
    <AuthGate role="admin">
      <AdminVerifikasiInner />
    </AuthGate>
  );
}

function formatDateTime(iso?: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID");
}

function AdminVerifikasiInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [bills, setBills] = React.useState<Bill[]>([]);
  const [q, setQ] = React.useState("");

  const [modal, setModal] = React.useState<PendingModalState>({
    open: false,
    billId: "",
    action: "approve",
  });

  const pending = React.useMemo(() => {
    const base = bills.filter((b) => b.status === "menunggu_verifikasi");
    const qq = q.trim().toLowerCase();
    if (!qq) return base;
    return base.filter((b) => {
      const name = (b.namaLengkap ?? "").toLowerCase();
      const email = (b.email ?? "").toLowerCase();
      const kode = (b.kodeKonfirmasi ?? "").toLowerCase();
      return name.includes(qq) || email.includes(qq) || kode.includes(qq) || b.periode.label.toLowerCase().includes(qq);
    });
  }, [bills, q]);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiAdminGetBills();
      if (!res.ok) throw new Error(res.error);
      setBills(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function onConfirmVerify() {
    const { billId, action } = modal;
    if (!billId) return;

    try {
      const res = await apiAdminVerifyBill(billId, action);
      if (!res.ok) throw new Error(res.error);
      toast.success(action === "approve" ? "Verifikasi disetujui" : "Verifikasi ditolak");
      setModal((m) => ({ ...m, open: false }));
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal memverifikasi");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-primary" style={{ fontFamily: "var(--font-display)" }}>Verifikasi Pembayaran</h1>
          <p className="mt-2 text-sm text-muted-foreground">Klaim dengan status menunggu verifikasi</p>
        </div>

        <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:items-center">
          <div className="w-full md:w-[320px]">
            <Input className="w-full rounded-[6px] border-border" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama/email/kode/periode" />
          </div>
          <div className="text-xs font-semibold text-muted-foreground">{pending.length} item</div>
        </div>
      </div>

      {loading ? (
        <div className="cipher-card p-4 md:p-5">Memuat…</div>
      ) : error ? (
        <div className="cipher-card p-4 text-sm font-semibold text-destructive">{error}</div>
      ) : pending.length === 0 ? (
        <EmptyState
          title="Tidak ada klaim menunggu verifikasi"
          description={q ? "Coba kata kunci lain." : "Klaim pembayaran baru akan muncul di sini."}
        />
      ) : (
        <div className="cipher-card p-4 md:p-5">
          <div className="space-y-3 md:hidden">
            {pending.map((b) => (
              <div key={b.id} className="rounded-xl border bg-muted/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-primary break-words">{b.namaLengkap ?? "-"}</div>
                    <div className="mt-0.5 text-xs font-semibold text-muted-foreground break-all">{b.email ?? "-"}</div>
                  </div>
                  <StatusBadge status={b.status} className="shrink-0 whitespace-nowrap" />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 border-t pt-3 text-xs">
                  <div>
                    <div className="cipher-th">Periode & Nominal</div>
                    <div className="mt-1 font-bold text-primary cipher-num">{formatRupiah(b.nominal)}</div>
                    <div className="mt-0.5 font-semibold text-muted-foreground">{b.periode.label}</div>
                  </div>
                  <div>
                    <div className="cipher-th">Kode & Waktu</div>
                    <div className="mt-1 font-bold tracking-[0.2em] text-primary cipher-num">{(b.kodeKonfirmasi ?? "-").slice(0, 8)}</div>
                    <div className="mt-0.5 font-semibold text-muted-foreground">{formatDateTime(b.waktuKlaimISO)}</div>
                  </div>
                </div>
                <div className="mt-3 grid gap-2">
                  <InvoiceShareButton
                    waNumber=""
                    className="h-9 w-full rounded-[6px] border-border text-xs font-semibold"
                    data={{
                      id: b.id,
                      kode: b.kodeKonfirmasi || "-",
                      nama: b.namaLengkap || "-",
                      nominal: b.nominal,
                      tanggal: b.waktuKlaimISO || "",
                      status: b.status,
                    }}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      className="whitespace-nowrap bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20"
                      onClick={() => setModal({ open: true, billId: b.id, action: "approve" })}
                    >
                      Setujui
                    </Button>
                    <Button
                      className="whitespace-nowrap border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20"
                      onClick={() => setModal({ open: true, billId: b.id, action: "reject" })}
                    >
                      Tolak
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-[6px] border border-border md:block">
            <table className="min-w-full border-separate border-spacing-0 text-xs">
              <thead>
                <tr className="text-left text-white">
                  <th className="whitespace-nowrap bg-primary px-3 py-2.5 font-bold">Siswa</th>
                  <th className="whitespace-nowrap bg-primary px-3 py-2.5 font-bold">Periode & Nominal</th>
                  <th className="whitespace-nowrap bg-primary px-3 py-2.5 font-bold">Kode & Waktu</th>
                  <th className="whitespace-nowrap bg-primary px-3 py-2.5 font-bold">Status</th>
                  <th className="whitespace-nowrap bg-primary px-3 py-2.5 text-right font-bold">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((b) => (
                  <tr key={b.id} className="hover:[&>td]:bg-muted/40">
                    <td className="border-b border-border bg-white px-3 py-3 align-top">
                      <div className="whitespace-nowrap text-sm font-bold text-primary">{b.namaLengkap ?? "-"}</div>
                      <div className="mt-0.5 whitespace-nowrap text-[11px] font-semibold text-muted-foreground">{b.email ?? "-"}</div>
                    </td>
                    <td className="border-b border-border bg-white px-3 py-3 align-top">
                      <div className="cipher-num whitespace-nowrap text-sm font-bold text-primary">{formatRupiah(b.nominal)}</div>
                      <div className="mt-0.5 whitespace-nowrap text-[11px] font-semibold text-muted-foreground">{b.periode.label}</div>
                    </td>
                    <td className="border-b border-border bg-white px-3 py-3 align-top">
                      <div className="cipher-num whitespace-nowrap text-sm font-bold tracking-[0.2em] text-primary">{(b.kodeKonfirmasi ?? "-").slice(0, 8)}</div>
                      <div className="mt-0.5 whitespace-nowrap text-[11px] font-semibold text-muted-foreground">{formatDateTime(b.waktuKlaimISO)}</div>
                    </td>
                    <td className="border-b border-border bg-white px-3 py-3 align-top">
                      <StatusBadge status={b.status} className="inline-flex whitespace-nowrap" />
                    </td>
                    <td className="border-b border-border bg-white px-3 py-3 align-top">
                      <div className="flex items-center justify-end gap-2">
                        <InvoiceShareButton
                          waNumber=""
                          className="h-9 whitespace-nowrap rounded-[6px] border-border px-3 text-xs font-semibold"
                          label="Invoice WA"
                          data={{
                            id: b.id,
                            kode: b.kodeKonfirmasi || "-",
                            nama: b.namaLengkap || "-",
                            nominal: b.nominal,
                            tanggal: b.waktuKlaimISO || "",
                            status: b.status,
                          }}
                        />
                        <Button
                          className="h-9 whitespace-nowrap bg-emerald-500/15 px-3 text-emerald-800 hover:bg-emerald-500/20"
                          onClick={() => setModal({ open: true, billId: b.id, action: "approve" })}
                        >
                          Setujui
                        </Button>
                        <Button
                          className="h-9 whitespace-nowrap border border-destructive/30 bg-destructive/10 px-3 text-destructive hover:bg-destructive/20"
                          onClick={() => setModal({ open: true, billId: b.id, action: "reject" })}
                        >
                          Tolak
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={modal.open}
        title={modal.action === "approve" ? "Setujui klaim" : "Tolak klaim"}
        description="Aksi ini mengubah status tagihan dan memicu transaksi sistem (jika disetujui)."
        confirmLabel={modal.action === "approve" ? "Setujui (Lunas)" : "Tolak"}
        confirmVariant={modal.action === "approve" ? "default" : "destructive"}
        cancelLabel="Batal"
        onOpenChange={(open) => setModal((m) => ({ ...m, open }))}
        onConfirm={onConfirmVerify}
      />
    </div>
  );
}
