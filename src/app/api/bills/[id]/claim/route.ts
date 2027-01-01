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
    const nimVal = String(user?.nim ?? "").trim();
    const nominal = Number(own.nominal);
    const detail = [
      `Nama    : ${user?.nama ?? ""}`,
      ...(nimVal ? [`NIM     : ${nimVal}`] : []),
      `Nominal : Rp${nominal.toLocaleString("id-ID")}`,
      `Kode    : ${kodeKonfirmasi}`,
    ].join("\n");
    const text = [
      "Halo Bendahara, aku udah bayar kas ya 🙂‍↕️",
      "",
      "```",
      detail,
      "```",
      "",
      "Tolong diverifikasi ya, makasiee!",
    ].join("\n");

    return {
      bill: toBill(claimed),
      kodeKonfirmasi,
      waLink: buildWaLink(settings.wa_aktif, text),
    };
  });
}
