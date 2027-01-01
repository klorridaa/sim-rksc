import { buildWaLink, sheets, toBill } from "@/lib/apps-script";
import { runRoute } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { generateConfirmationCode } from "@/lib/qris";
import { ValidationError } from "@/lib/errors";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const session = await requireAuth();
    const { id } = await ctx.params;

    const bills = await sheets.getBillsByUser(session.sub);
    const own = bills.find((b) => String(b.id) === id);
    if (!own) throw new ValidationError("Tagihan tidak ditemukan");

    const kodeKonfirmasi = generateConfirmationCode();
    const [claimed, settings, user] = await Promise.all([
      sheets.claimBill(id, kodeKonfirmasi, session.sub),
      sheets.getPublicSettings(),
      sheets.getUserById(session.sub),
    ]);
    const text = [
      `Halo Admin, saya ${user?.nama ?? ""} (${user?.email ?? session.email}).`,
      `Periode: ${own.periode}`,
      `Nominal tagihan: Rp ${Number(own.nominal).toLocaleString("id-ID")}`,
      `Kode konfirmasi: ${kodeKonfirmasi}`,
      "Mohon dicek pembayaran saya. (Bukti transfer saya lampirkan manual di chat WhatsApp)",
    ].join("\n");

    return {
      bill: toBill(claimed),
      kodeKonfirmasi,
      waLink: buildWaLink(settings.wa_aktif, text),
    };
  });
}
