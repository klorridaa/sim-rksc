import * as React from "react";
import { apiClaimBill, apiGenerateQris, apiGetDashboard, apiGetMe, type ClaimResponse, type MeResponse } from "@/lib/api-client";
import type { Bill } from "@/lib/app-types";
import { formatPeriodeLabel as formatPeriodeLabelHuman, getPeriodeKodeIni } from "@/lib/period";

export function digitsOnly(s: string) { return String(s || "").replace(/\D/g, ""); }
export function formatPeriodeLabel(raw?: string) {
  const s = String(raw ?? "").trim();
  if (!s) return "-";
  return formatPeriodeLabelHuman(s);
}
export function buildWaLink({ waNumber, memberName, nim, nominal, kodeKonfirmasi }: { waNumber: string; memberName: string; nim?: string; nominal: number; kodeKonfirmasi: string }) {
  const digits = digitsOnly(waNumber);
  const finalKode = kodeKonfirmasi.trim().toUpperCase() || "(tersedia di sistem)";
  const nimVal = String(nim ?? "").trim();
  const rows: Array<[string, string]> = [
    ["Nama", memberName],
    ...(nimVal ? ([["NIM", nimVal]] as Array<[string, string]>) : []),
    ["Nominal", `Rp${nominal.toLocaleString("id-ID")}`],
    ["Kode", `\`${finalKode}\``],
  ];
  const w = Math.max(...rows.map(([k]) => k.length));
  const detail = rows.map(([k, v]) => `*${k}*${" ".repeat(w - k.length)} : ${v}`).join("\n");
  const lines = [
    "Halo Bendahara, aku udah bayar kas ya 🙂‍↕️",
    "",
    "```",
    detail,
    "```",
    "",
    "Tolong diverifikasi ya, makasiee!",
  ];
  const text = encodeURIComponent(lines.join("\n"));
  if (!digits) return "";
  return `https://wa.me/${digits}?text=${text}`;
}

export function useMemberPaymentPanel() {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [me, setMe] = React.useState<MeResponse | null>(null);
  const [activeBill, setActiveBill] = React.useState<Bill | null>(null);
  const [arrearsBill, setArrearsBill] = React.useState<Bill | null>(null);
  const [payBill, setPayBill] = React.useState<Bill | null>(null);
  const [bills, setBills] = React.useState<Bill[]>([]);
  const [memberName, setMemberName] = React.useState("Anggota");
  const [waNumber, setWaNumber] = React.useState("");
  const [qrisOpen, setQrisOpen] = React.useState(false);
  const [qrisBusy, setQrisBusy] = React.useState(false);
  const [qrisDataUrl, setQrisDataUrl] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    let mounted = true;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const [meRes, dashRes] = await Promise.all([apiGetMe(), apiGetDashboard()]);
        if (!mounted) return;
        if (!meRes.ok) { setError(meRes.error); return; }
        if (!dashRes.ok) { setError(dashRes.error); return; }
        setMe(meRes.data);
        setMemberName(meRes.data.namaLengkap || "Anggota");
        if ("settings" in dashRes.data) {
          const wa = dashRes.data.settings.waNumbers.find((w) => w.isActive)?.nomor ?? "";
          setWaNumber(wa);
          const bills = dashRes.data.bills;
          setBills(bills);
          const activeCode = String(dashRes.data.settings.periodeAktif || "") || getPeriodeKodeIni(dashRes.data.settings.period.periodeTagihan, new Date());
          const active = bills.find((b) => String(b.periode?.label) === activeCode) ?? null;
          const unpaid = bills.filter((b) => b.status === "belum_bayar" || b.status === "ditolak").sort((a, b) => String(a.periode?.label).localeCompare(String(b.periode?.label)));
          const currentBill = active ?? unpaid[0] ?? bills[0] ?? null;
          setActiveBill(currentBill);
          const activeSettled = !active || active.status === "lunas" || active.status === "menunggu_verifikasi";
          const nextArrears = unpaid.find((b) => String(b.id) !== String(currentBill?.id ?? "")) ?? null;
          setArrearsBill(activeSettled ? nextArrears : null);
          setPayBill(currentBill ?? nextArrears ?? null);
        } else {
          setError("Data dashboard member tidak tersedia.");
        }
      } catch (e) {
        if (!mounted) return;
        setError(e instanceof Error ? e.message : "Gagal memuat data pembayaran");
      } finally {
        if (mounted) setLoading(false);
      }
    }
    run();
    return () => { mounted = false; };
  }, []);

  async function openQrisFor(bill: Bill | null) {
    if (qrisBusy) return;
    if (!bill) { setError("Tagihan tidak ditemukan. Muat ulang halaman."); return; }
    setError(null);
    try {
      setQrisBusy(true);
      setPayBill(bill);
      setQrisDataUrl(undefined);
      const qrisRes = await apiGenerateQris({ billId: bill.id });
      if (!qrisRes.ok) throw new Error(qrisRes.error);
      setQrisDataUrl(qrisRes.data.dataUrl);
      setQrisOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal menyiapkan QRIS");
      setQrisOpen(false);
    } finally {
      setQrisBusy(false);
    }
  }

  async function submitKonfirmasi(): Promise<ClaimResponse> {
    if (!payBill) throw new Error("Tagihan tidak ditemukan");
    const res = await apiClaimBill(payBill.id);
    if (!res.ok) throw new Error(res.error);
    const claimed = res.data.bill;
    if (String(claimed.id) === String(activeBill?.id ?? "")) setActiveBill(claimed);
    if (String(claimed.id) === String(arrearsBill?.id ?? "")) setArrearsBill(null);
    if (String(claimed.id) === String(payBill?.id ?? "")) setPayBill(claimed);
    setBills((prev) => prev.map((b) => (String(b.id) === String(claimed.id) ? claimed : b)));
    setQrisOpen(true);
    return res.data;
  }

  return { loading, error, me, activeBill, arrearsBill, payBill, bills, memberName, waNumber, qrisOpen, qrisBusy, qrisDataUrl, openQrisFor, submitKonfirmasi, formatPeriodeLabel };
}
