import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InvoiceCard } from "@/components/app/InvoiceCard";
import { repository } from "@/lib/repository";

export const instant = false;

type Props = { params: Promise<{ id: string }> };

async function getData(id: string) {
  return repository.bills_getPublicInvoice(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  await connection();
  const { id } = await params;
  const data = await getData(id);
  if (!data) return { title: "Invoice tidak ditemukan" };
  const status = data.bill.status === "lunas" ? "LUNAS" : "MENUNGGU VERIFIKASI";
  const nominal = `Rp${Number(data.bill.nominal || 0).toLocaleString("id-ID")}`;
  const title = `Invoice ${data.bill.kode_konfirmasi || id} - ${status}`;
  const description = `Bukti pembayaran kas ${data.nama || "Anggota"} • ${nominal} • ${status}`;
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [`/invoice/${encodeURIComponent(id)}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/invoice/${encodeURIComponent(id)}/opengraph-image`],
    },
  };
}

export default async function InvoicePage({ params }: Props) {
  await connection();
  const { id } = await params;
  const data = await getData(id);
  if (!data) notFound();
  const { bill, nama, nim } = data;
  return (
    <main className="min-h-screen bg-muted px-4 py-10">
      <div className="mx-auto flex max-w-[480px] flex-col items-center gap-4">
        <InvoiceCard
          data={{
            id: bill.id,
            kode: bill.kode_konfirmasi || "-",
            nama: nama || "-",
            nim: nim || undefined,
            nominal: Number(bill.nominal || 0),
            tanggal: bill.waktu_klaim || bill.created_at || "",
            status: bill.status,
          }}
        />
        <p className="text-center text-xs text-muted-foreground">Bukti pembayaran SIM Kas Kelas RKS-C.</p>
      </div>
    </main>
  );
}
