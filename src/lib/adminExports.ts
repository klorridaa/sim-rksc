"use client";

import type { Transaction } from "@/lib/app-types";
import { formatRupiah } from "@/lib/format";

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function csvEscape(v: unknown) {
  const s = String(v ?? "");
  if (/[\n\r,\"]/g.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}

export async function exportAdminTransactionsCsv(transactions: Transaction[], filenameBase: string) {
  const header = ["Tanggal", "Tipe", "Kategori", "Nominal", "Keterangan"];
  const rows = transactions.map((t) => {
    const tanggal = t.tanggalISO ? new Date(t.tanggalISO).toLocaleString("id-ID") : "";
    return [tanggal, t.tipe, t.kategori, String(t.nominal), t.keterangan];
  });

  const csv = [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  downloadBlob(blob, `${filenameBase}.csv`);
}

export async function exportAdminTransactionsPdf(transactions: Transaction[], filenameBase: string) {
  type JsPDFDoc = {
    text: (text: string, x: number, y: number) => void;
    autoTable: (opts: Record<string, unknown>) => void;
    output: (type: "blob") => Blob;
  };
  type JsPDFCtor = new (opts: { orientation: string; unit: string; format: string }) => JsPDFDoc;

  const jsPdfMod = (await import("jspdf")) as unknown as { default: JsPDFCtor };
  await import("jspdf-autotable");

  const doc = new jsPdfMod.default({ orientation: "landscape", unit: "pt", format: "a4" });

  doc.text("SIM Kas Kelas — Transaksi", 40, 30);
  doc.autoTable({
    startY: 50,
    head: [["Tanggal", "Tipe", "Kategori", "Nominal", "Keterangan"]],
    body: transactions.map((t) => [
      t.tanggalISO ? new Date(t.tanggalISO).toLocaleString("id-ID") : "",
      t.tipe,
      t.kategori,
      formatRupiah(t.nominal),
      t.keterangan,
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [15, 20, 50] },
  });

  const blob = doc.output("blob");
  downloadBlob(blob, `${filenameBase}.pdf`);
}

export async function exportAdminTransactionsExcel(transactions: Transaction[], filenameBase: string) {
  const res = await fetch("/api/admin/exports/transactions/excel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transactions }),
  });

  if (!res.ok) {
    const msg = await res.text().catch(() => "");
    throw new Error(msg || "Gagal mengekspor Excel");
  }

  const blob = await res.blob();
  downloadBlob(blob, `${filenameBase}.xlsx`);
}
