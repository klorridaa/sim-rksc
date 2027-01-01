import { sheets } from "@/lib/apps-script";
import { readJson, runRoute, str } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import { convertStaticToDynamicQris, generateQrisImage } from "@/lib/qris";
import { getPeriodeKodeIni } from "@/lib/period";
import { ValidationError } from "@/lib/errors";

export async function POST(req: Request) {
  return runRoute(async () => {
    const session = await requireAuth();
    const body = await readJson(req);
    const requestedId = str(body?.billId);

    const [settings, bills] = await Promise.all([sheets.getAdminSettings(), sheets.getBillsByUser(session.sub)]);

    if (!settings.qris_static) throw new ValidationError("QRIS statis belum dikonfigurasi admin");

    const nominalOverrideRaw = body?.nominal;
    const nominalOverride =
      session.role === "admin" && nominalOverrideRaw !== undefined
        ? Number(nominalOverrideRaw)
        : null;

    if (session.role === "admin" && nominalOverride !== null) {
      if (!Number.isInteger(nominalOverride) || nominalOverride <= 0) {
        throw new ValidationError("Nominal preview harus bilangan bulat positif");
      }
      const payload = convertStaticToDynamicQris(String(settings.qris_static), nominalOverride);
      const { dataUrl, svg } = await generateQrisImage(payload);
      return {
        billId: "",
        periode: String(settings.periode_aktif || ""),
        nominal: nominalOverride,
        payload,
        dataUrl,
        svg,
      };
    }

    const bill = requestedId
      ? bills.find((b) => String(b.id) === requestedId)
      : bills.find((b) => String(b.periode) === String(settings.periode_aktif)) ??
        bills.find((b) => String(b.periode) === getPeriodeKodeIni(settings.periode_tagihan, new Date())) ??
        bills.find((b) => b.status === "belum_bayar") ??
        bills[0];

    if (!bill) throw new ValidationError("Tagihan tidak ditemukan");

    const payload = convertStaticToDynamicQris(String(settings.qris_static), Number(bill.nominal));
    const { dataUrl, svg } = await generateQrisImage(payload);

    // qris_static tidak pernah dikembalikan ke client.
    return {
      billId: String(bill.id),
      periode: String(bill.periode),
      nominal: Number(bill.nominal),
      payload,
      dataUrl,
      svg,
    };
  });
}
