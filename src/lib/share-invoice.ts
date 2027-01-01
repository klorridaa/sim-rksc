import { toBlob } from "html-to-image";
import { digitsOnly } from "@/components/app/useMemberPaymentPanel";

export type InvoiceShareData = {
  id: string;
  kode: string;
  nama: string;
  nim?: string;
  nominal: number;
  status: string;
};

export function buildInvoiceWaText(data: InvoiceShareData, origin: string) {
  const nimVal = String(data.nim ?? "").trim();
  const status = data.status === "lunas" ? "LUNAS" : "MENUNGGU VERIFIKASI";
  const rows: Array<[string, string]> = [
    ["Nama", data.nama],
    ...(nimVal ? ([["NIM", nimVal]] as Array<[string, string]>) : []),
    ["Nominal", `Rp${Number(data.nominal || 0).toLocaleString("id-ID")}`],
    ["Kode", data.kode || "-"],
    ["Status", status],
  ];
  const w = Math.max(...rows.map(([k]) => k.length));
  const detail = rows.map(([k, v]) => `${k.padEnd(w, " ")} : ${v}`).join("\n");
  const lines = [
    "Halo Bendahara, aku udah bayar kas ya 🙂‍↕️",
    "",
    "```",
    detail,
    "```",
    "",
    `Invoice: ${origin}/invoice/${encodeURIComponent(data.id)}`,
    "",
    "Tolong diverifikasi ya, makasiee!",
  ];
  return lines.join("\n");
}

export function buildWaUrl(waNumber: string, text: string) {
  const digits = digitsOnly(waNumber);
  const encoded = encodeURIComponent(text);
  if (!digits) return `https://wa.me/?text=${encoded}`;
  return `https://wa.me/${digits}?text=${encoded}`;
}

export async function shareInvoice(opts: {
  element: HTMLElement;
  data: InvoiceShareData;
  waNumber: string;
}): Promise<"shared" | "wa" | "copied"> {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const text = buildInvoiceWaText(opts.data, origin);

  // Coba Web Share API dengan file (mobile/yang support)
  try {
    const blob = await toBlob(opts.element, { pixelRatio: 2, backgroundColor: "#F1F5F9", cacheBust: true });
    if (blob) {
      const file = new File([blob], `invoice-${opts.data.kode || opts.data.id}.png`, { type: "image/png" });
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (typeof nav.share === "function" && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({ files: [file], text });
        return "shared";
      }
    }
  } catch (e) {
    // User cancel share / not supported -> fallback WA link
    if (e instanceof Error && e.name === "AbortError") return "shared";
  }

  const url = buildWaUrl(opts.waNumber, text);
  window.open(url, "_blank", "noopener,noreferrer");
  return "wa";
}
