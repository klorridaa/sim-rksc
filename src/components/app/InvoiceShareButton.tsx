"use client";

import * as React from "react";
import { toast } from "sonner";
import { Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { InvoiceCard, type InvoiceCardData } from "@/components/app/InvoiceCard";
import { shareInvoice } from "@/lib/share-invoice";

export function InvoiceShareButton({
  data,
  waNumber,
  className,
  label = "Kirim Invoice ke WA",
}: {
  data: InvoiceCardData;
  waNumber: string;
  className?: string;
  label?: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [busy, setBusy] = React.useState(false);

  async function onShare() {
    if (!ref.current) return;
    setBusy(true);
    try {
      const mode = await shareInvoice({
        element: ref.current,
        data: { id: data.id, kode: data.kode, nama: data.nama, nim: data.nim, nominal: data.nominal, status: data.status },
        waNumber,
      });
      if (mode === "shared") toast.success("Invoice siap dikirim");
      else if (mode === "wa") toast.success("WhatsApp dibuka dengan preview invoice");
      else toast.success("Teks invoice disalin");
    } catch {
      toast.error("Gagal menyiapkan invoice");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div style={{ position: "fixed", left: -9999, top: 0, pointerEvents: "none" }} aria-hidden>
        <div ref={ref}>
          <InvoiceCard data={data} />
        </div>
      </div>
      <Button type="button" variant="outline" className={className} disabled={busy} onClick={() => void onShare()}>
        <Share2 className="size-4" />
        {busy ? "Menyiapkan..." : label}
      </Button>
    </>
  );
}
