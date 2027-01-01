import * as React from "react";

export type InvoiceCardData = {
  id: string;
  kode: string;
  nama: string;
  nim?: string;
  nominal: number;
  tanggal: string;
  status: "menunggu_verifikasi" | "lunas" | "belum_bayar" | "ditolak" | string;
};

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

export function InvoiceCard({ data }: { data: InvoiceCardData }) {
  const tone = statusTone[data.status] ?? statusTone.belum_bayar;
  const label = statusLabel[data.status] ?? data.status.toUpperCase();
  const tgl = data.tanggal ? new Date(data.tanggal) : null;
  const tanggalText = tgl && !Number.isNaN(tgl.getTime())
    ? tgl.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "-";

  const rows: Array<[string, string]> = [
    ["Kode", data.kode || "-"],
    ["Nama", data.nama || "-"],
    ...(data.nim ? ([["NIM", data.nim]] as Array<[string, string]>) : []),
    ["Nominal", `Rp${Number(data.nominal || 0).toLocaleString("id-ID")}`],
    ["Tanggal", tanggalText],
  ];

  return (
    <div
      id="invoice-card"
      style={{
        width: 420,
        maxWidth: "100%",
        background: "#FFFFFF",
        border: "1px solid #E2E8F0",
        borderRadius: 16,
        overflow: "hidden",
        fontFamily: "Arial, Helvetica, sans-serif",
        color: "#0F172A",
      }}
    >
      <div style={{ background: "#0F172A", padding: "20px 24px", color: "#FFFFFF" }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", opacity: 0.8, textTransform: "uppercase" }}>SIM RKS-C</div>
        <div style={{ marginTop: 6, fontSize: 22, fontWeight: 800, letterSpacing: "-0.02em" }}>Bukti Pembayaran Kas</div>
      </div>
      <div style={{ padding: "20px 24px" }}>
        <div style={{ display: "inline-block", padding: "6px 12px", borderRadius: 999, background: tone.bg, color: tone.fg, border: `1px solid ${tone.border}`, fontSize: 11, fontWeight: 800, letterSpacing: "0.06em" }}>
          {label}
        </div>
        <div style={{ marginTop: 18, display: "grid", gap: 10 }}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 16, alignItems: "baseline", borderBottom: "1px dashed #E2E8F0", paddingBottom: 8 }}>
              <span style={{ fontSize: 12, color: "#64748B", fontWeight: 600 }}>{k}</span>
              <span style={{ fontSize: 13, color: "#0F172A", fontWeight: 700, textAlign: "right", wordBreak: "break-word" }}>{v}</span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 18, fontSize: 10, color: "#94A3B8", lineHeight: 1.5 }}>
          Invoice #{data.id} · SIM Kas Kelas RKS-C
        </div>
      </div>
    </div>
  );
}
