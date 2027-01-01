import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { repository } from "@/lib/repository";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Props = { params: Promise<{ id: string }> };

const statusLabel: Record<string, string> = {
  menunggu_verifikasi: "MENUNGGU VERIFIKASI",
  lunas: "LUNAS",
  belum_bayar: "BELUM BAYAR",
  ditolak: "DITOLAK",
};
const statusTone: Record<string, { bg: string; fg: string; border: string }> = {
  menunggu_verifikasi: { bg: "#FEF3C7", fg: "#92400E", border: "#F59E0B" },
  lunas: { bg: "#DCFCE7", fg: "#166534", border: "#22C55E" },
  belum_bayar: { bg: "#F1F5F9", fg: "#334155", border: "#94A3B8" },
  ditolak: { bg: "#FEE2E2", fg: "#991B1B", border: "#EF4444" },
};

export default async function Image({ params }: Props) {
  await connection();
  const { id } = await params;
  const data = await repository.bills_getPublicInvoice(id).catch(() => null);
  const bill = data?.bill;
  const nama = data?.nama || "-";
  const nim = data?.nim || "";
  const kode = bill?.kode_konfirmasi || "-";
  const nominal = `Rp${Number(bill?.nominal || 0).toLocaleString("id-ID")}`;
  const status = bill?.status || "belum_bayar";
  const label = statusLabel[status] ?? status.toUpperCase();
  const tone = statusTone[status] ?? statusTone.belum_bayar;
  const tgl = bill?.waktu_klaim || bill?.created_at || "";
  const tanggal = tgl ? new Date(tgl).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "-";

  const rows: Array<[string, string]> = [
    ["Kode", kode],
    ["Nama", nama],
    ...(nim ? ([["NIM", nim]] as Array<[string, string]>) : []),
    ["Nominal", nominal],
    ["Tanggal", tanggal],
  ];

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#F1F5F9", padding: 48, fontFamily: "Arial, sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", width: "100%", background: "#FFFFFF", border: "2px solid #E2E8F0", borderRadius: 28, overflow: "hidden" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#0F172A", padding: "28px 36px", color: "#FFFFFF" }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: 3, opacity: 0.8 }}>SIM RKS-C</div>
              <div style={{ fontSize: 40, fontWeight: 800, marginTop: 6 }}>Bukti Pembayaran Kas</div>
            </div>
            <div style={{ display: "flex", padding: "10px 18px", borderRadius: 999, background: tone.bg, color: tone.fg, border: `2px solid ${tone.border}`, fontSize: 18, fontWeight: 800 }}>
              {label}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", padding: "28px 36px", gap: 14 }}>
            {rows.map(([k, v]) => (
              <div key={k} style={{ display: "flex", justifyContent: "space-between", borderBottom: "2px dashed #E2E8F0", paddingBottom: 10 }}>
                <span style={{ fontSize: 24, color: "#64748B", fontWeight: 600 }}>{k}</span>
                <span style={{ fontSize: 26, color: "#0F172A", fontWeight: 800 }}>{v}</span>
              </div>
            ))}
            <div style={{ display: "flex", fontSize: 18, color: "#94A3B8", marginTop: 8 }}>Invoice #{id}</div>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
