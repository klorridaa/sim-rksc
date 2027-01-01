"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { EmptyState } from "@/components/app/EmptyState";
import { StatusBadge } from "@/components/app/StatusBadge";
import { ConfirmModal } from "@/components/app/ConfirmModal";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";

import { apiAdminGetBills, apiAdminVerifyBill } from "@/lib/api-client";
import type { Bill } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";
import { toast } from "sonner";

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
          <div className="space-y-3 sm:hidden">
            {pending.map((b) => (
              <div key={b.id} className="rounded-xl border bg-muted/50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-primary break-words">{b.namaLengkap ?? "-"}</div>
                    <div className="mt-0.5 text-xs font-semibold text-muted-foreground break-all">{b.email ?? "-"}</div>
                  </div>
                  <StatusBadge status={b.status} className="shrink-0" />
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-xs">
                  <div>
                    <div className="cipher-th">Periode</div>
                    <div className="mt-1 font-semibold text-primary">{b.periode.label}</div>
                  </div>
                  <div>
                    <div className="cipher-th">Nominal</div>
                    <div className="mt-1 font-semibold text-primary cipher-num">{formatRupiah(b.nominal)}</div>
                  </div>
                  <div>
                    <div className="cipher-th">Kode</div>
                    <div className="mt-1 font-semibold tracking-[0.2em] text-primary cipher-num">{(b.kodeKonfirmasi ?? "").slice(0, 4)}</div>
                  </div>
                  <div>
                    <div className="cipher-th">Waktu klaim</div>
                    <div className="mt-1 font-semibold text-muted-foreground">{formatDateTime(b.waktuKlaimISO)}</div>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    className="bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20"
                    onClick={() => setModal({ open: true, billId: b.id, action: "approve" })}
                  >
                    Setujui
                  </Button>
                  <Button
                    className="border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20"
                    onClick={() => setModal({ open: true, billId: b.id, action: "reject" })}
                  >
                    Tolak
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <Table>
              <thead>
                <tr className="text-left cipher-th">
                  <th className="min-w-[180px]">Nama</th>
                  <th className="min-w-[180px]">Email</th>
                  <th className="min-w-[140px]">Periode</th>
                  <th className="min-w-[140px]">Nominal</th>
                  <th className="min-w-[150px]">Kode Konfirmasi</th>
                  <th className="min-w-[190px]">Waktu Klaim</th>
                  <th className="min-w-[210px]">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((b) => (
                  <tr key={b.id} className="border-t">
                    <td className="py-3 text-sm font-semibold text-primary">{b.namaLengkap ?? "-"}</td>
                    <td className="py-3 text-sm font-semibold text-muted-foreground">{b.email ?? "-"}</td>
                    <td className="py-3 text-sm font-semibold text-primary">{b.periode.label}</td>
                    <td className="py-3 text-sm font-semibold text-primary">{formatRupiah(b.nominal)}</td>
                    <td className="py-3 text-sm font-semibold">
                      <span className="cipher-num tracking-[0.3em]">{(b.kodeKonfirmasi ?? "").slice(0, 4)}</span>
                    </td>
                    <td className="py-3 text-sm font-semibold text-muted-foreground">{formatDateTime(b.waktuKlaimISO)}</td>
                    <td className="py-3">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="flex-1">
                          <StatusBadge status={b.status} className="w-full justify-center" />
                        </div>
                        <Button
                          className="bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20"
                          onClick={() => setModal({ open: true, billId: b.id, action: "approve" })}
                        >
                          Setujui
                        </Button>
                        <Button
                          className="border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20"
                          onClick={() => setModal({ open: true, billId: b.id, action: "reject" })}
                        >
                          Tolak
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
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
