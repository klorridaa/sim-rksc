"use client";

import * as React from "react";

import { AuthGate } from "@/components/app/AuthGate";
import { ConfirmModal } from "@/components/app/ConfirmModal";
import { EmptyState } from "@/components/app/EmptyState";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { apiAdminCreateTransaction, apiAdminDeleteTransaction, apiAdminGetTransactions } from "@/lib/api-client";
import type { Transaction } from "@/lib/app-types";
import { toast } from "sonner";
import { formatRupiah } from "@/lib/format";

type Tipe = "masuk" | "keluar" | "semua";

type ManualModalState = {
  open: boolean;
  tipe: "masuk" | "keluar";
  nominal: string;
  tanggalISO: string;
  kategori: string;
  keterangan: string;
};

type DeleteModalState = {
  open: boolean;
  id: string;
};

export default function AdminTransaksiPage() {
  return (
    <AuthGate role="admin">
      <AdminTransaksiInner />
    </AuthGate>
  );
}

function isoFromDateInput(date: string) {
  if (!date) return new Date().toISOString();
  const [y, m, d] = date.split("-").map((x) => Number(x));
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return dt.toISOString();
}

function formatDateTime(iso?: string) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID");
}

function AdminTransaksiInner() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [tipe, setTipe] = React.useState<Tipe>("semua");
  const [q, setQ] = React.useState("");
  const [transactions, setTransactions] = React.useState<Transaction[]>([]);

  const [manualModal, setManualModal] = React.useState<ManualModalState>({
    open: false,
    tipe: "masuk",
    nominal: "",
    tanggalISO: new Date().toISOString().slice(0, 10),
    kategori: "",
    keterangan: "",
  });

  const [deleteModal, setDeleteModal] = React.useState<DeleteModalState>({ open: false, id: "" });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiAdminGetTransactions({
        tipe: tipe === "semua" ? "semua" : tipe,
        q,
      });
      if (!res.ok) throw new Error(res.error);
      setTransactions(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat data");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipe, q]);

  async function onCreateManual() {
    try {
      const nominal = Number(manualModal.nominal);
      if (!Number.isFinite(nominal) || nominal <= 0) {
        toast.error("Nominal harus bilangan positif");
        return;
      }
      if (!manualModal.kategori.trim()) {
        toast.error("Kategori wajib diisi");
        return;
      }
      if (!manualModal.keterangan.trim()) {
        toast.error("Keterangan wajib diisi");
        return;
      }

      const res = await apiAdminCreateTransaction({
        tipe: manualModal.tipe,
        nominal,
        tanggalISO: isoFromDateInput(manualModal.tanggalISO),
        kategori: manualModal.kategori.trim(),
        keterangan: manualModal.keterangan.trim(),
      });
      if (!res.ok) throw new Error(res.error);

      toast.success("Transaksi manual tersimpan");
      setManualModal((m) => ({ ...m, open: false }));
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menyimpan transaksi");
    }
  }

  async function onDelete() {
    try {
      if (!deleteModal.id) return;
      const res = await apiAdminDeleteTransaction(deleteModal.id);
      if (!res.ok) throw new Error(res.error);
      toast.success("Transaksi dihapus");
      setDeleteModal({ open: false, id: "" });
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Gagal menghapus transaksi");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#0F1432]" style={{ fontFamily: "var(--font-display)" }}>Transaksi</h1>
          <p className="mt-2 text-sm text-[#6B6B6B]">Filter + tambah manual + hapus</p>
        </div>

        <div className="flex w-full flex-col gap-2 md:w-auto md:flex-row md:items-center">
          <div className="w-full md:w-[210px]">
            <Select value={tipe} onValueChange={(v) => setTipe(v as Tipe)}>
              <SelectTrigger className="w-full rounded-[6px] border-[#E8E8EC]">
                <SelectValue placeholder="Tipe" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua</SelectItem>
                <SelectItem value="masuk">Masuk</SelectItem>
                <SelectItem value="keluar">Keluar</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="w-full md:w-[320px]">
            <Input className="w-full rounded-[6px] border-[#E8E8EC]" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari keterangan/kategori" />
          </div>

          <Button
            className="w-full rounded-[6px] bg-[#FFAA01] text-[#0F1432] hover:bg-[#E59900] md:w-auto"
            onClick={() =>
                setManualModal({
                  open: true,
                  tipe: "masuk",
                  nominal: "",
                  tanggalISO: new Date().toISOString().slice(0, 10),
                  kategori: "",
                  keterangan: "",
                })
              }
            >
              Tambah manual
            </Button>
          </div>
        </div>

      {loading ? (
        <div className="cipher-card p-4 md:p-5">Memuat…</div>
      ) : error ? (
        <div className="cipher-card p-4 text-sm font-semibold text-[#FF0020]">{error}</div>
      ) : transactions.length === 0 ? (
        <EmptyState
          title="Tidak ada transaksi"
          description={q || tipe !== "semua" ? "Coba ubah filter pencarian." : "Transaksi baru akan tampil di sini."}
        />
      ) : (
        <div className="cipher-card p-4 md:p-5">
          <div className="space-y-3 sm:hidden">
            {transactions.map((t) => (
              <div key={t.id} className="rounded-xl border bg-[#F6F6FB]/50 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#6B6B7F]">{formatDateTime(t.tanggalISO)}</div>
                    <div className="mt-0.5 text-sm font-bold text-[#0F1432] break-words">{t.kategori}</div>
                  </div>
                  <span className="shrink-0 text-xs font-bold uppercase text-[#0F1432]">{t.tipe}</span>
                </div>
                <div className="mt-2 text-base font-black text-[#0F1432] cipher-num">{formatRupiah(t.nominal)}</div>
                {t.keterangan ? <div className="mt-1 text-xs font-semibold text-[#6B6B7F] break-words">{t.keterangan}</div> : null}
                <div className="mt-3">
                  <Button
                    className="w-full border border-[#FF0020]/30 bg-[#FF0020]/10 text-[#FF0020] hover:bg-[#FF0020]/20"
                    onClick={() => setDeleteModal({ open: true, id: t.id })}
                  >
                    Hapus
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden overflow-x-auto sm:block">
            <Table>
              <thead>
                <tr className="text-left cipher-th">
                  <th className="min-w-[190px]">Tanggal</th>
                  <th className="min-w-[90px]">Tipe</th>
                  <th className="min-w-[150px]">Kategori</th>
                  <th className="min-w-[140px]">Nominal</th>
                  <th className="min-w-[220px]">Keterangan</th>
                  <th className="min-w-[110px]">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className="border-t">
                    <td className="py-3 text-sm font-semibold text-[#6B6B7F]">{formatDateTime(t.tanggalISO)}</td>
                    <td className="py-3 text-sm font-semibold text-[#0F1432]">{t.tipe}</td>
                    <td className="py-3 text-sm font-semibold text-[#0F1432]">{t.kategori}</td>
                    <td className="py-3 text-sm font-semibold text-[#0F1432]">{formatRupiah(t.nominal)}</td>
                    <td className="py-3 text-sm font-semibold text-[#6B6B7F]">{t.keterangan}</td>
                    <td className="py-3">
                      <Button
                        className="border border-[#FF0020]/30 bg-[#FF0020]/10 text-[#FF0020] hover:bg-[#FF0020]/20"
                        onClick={() => setDeleteModal({ open: true, id: t.id })}
                      >
                        Hapus
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={deleteModal.open}
        title="Hapus transaksi"
        description="Transaksi akan dihapus permanen."
        confirmLabel="Hapus"
        confirmVariant="destructive"
        cancelLabel="Batal"
        onOpenChange={(open) => setDeleteModal((d) => ({ ...d, open }))}
        onConfirm={onDelete}
      />

      <ConfirmModal
        open={manualModal.open}
        title="Tambah transaksi manual"
        description="Isi data, lalu konfirmasi simpan ke sistem."
        confirmLabel="Simpan"
        confirmVariant="default"
        cancelLabel="Batal"
        onOpenChange={(open) => setManualModal((m) => ({ ...m, open }))}
        onConfirm={onCreateManual}
      />

      {manualModal.open ? (
        <div className="fixed inset-0 z-[60] pointer-events-none">
          {/* dummy overlay to keep dialog style parity; form stays inside card below */}
        </div>
      ) : null}

      {manualModal.open ? (
        <div className="-mt-5">
          <div className="cipher-card p-4 md:p-5">
            <div className="cipher-title">Form transaksi manual</div>
            <div className="mt-1 cipher-sub">Konfirmasi modal di atas tombol simpan</div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#6B6B7F]">Tipe</div>
                <Select value={manualModal.tipe} onValueChange={(v) => setManualModal((m) => ({ ...m, tipe: v as ManualModalState["tipe"] }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="masuk">Masuk</SelectItem>
                    <SelectItem value="keluar">Keluar</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#6B6B7F]">Nominal</div>
                <Input value={manualModal.nominal} onChange={(e) => setManualModal((m) => ({ ...m, nominal: e.target.value }))} type="number" placeholder="20000" />
              </div>

              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#6B6B7F]">Tanggal</div>
                <Input value={manualModal.tanggalISO} onChange={(e) => setManualModal((m) => ({ ...m, tanggalISO: e.target.value }))} type="date" />
              </div>

              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#6B6B7F]">Kategori</div>
                <Input value={manualModal.kategori} onChange={(e) => setManualModal((m) => ({ ...m, kategori: e.target.value }))} placeholder="Iuran Kelas" />
              </div>

              <div className="space-y-1 md:col-span-2">
                <div className="text-xs font-semibold text-[#6B6B7F]">Keterangan</div>
                <Input value={manualModal.keterangan} onChange={(e) => setManualModal((m) => ({ ...m, keterangan: e.target.value }))} placeholder="Catatan transaksi" />
              </div>
            </div>
          </div>

          <div className="mt-4 flex justify-end">
            <Button
              className="h-9 bg-[#FFAA01] text-[#0F1432] hover:bg-[#FFAA01]/90"
              onClick={() => {
                // confirm dialog will handle saving
              }}
              disabled
            >
              Isi lalu klik tombol konfirmasi di dialog
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
