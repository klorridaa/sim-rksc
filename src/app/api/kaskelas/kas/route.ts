import { requireAdmin } from "@/lib/auth";
import { num, readJson, runRoute, str } from "@/lib/api-response";
import { recordKasPayment } from "@/lib/kaskelas-repository";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    const hariCoverRaw = body?.hari_cover;
    return recordKasPayment({
      student_id: str(body?.student_id),
      jumlah: num(body?.jumlah),
      tanggal_bayar: body?.tanggal_bayar ? str(body?.tanggal_bayar) : undefined,
      hari_cover: hariCoverRaw === undefined || hariCoverRaw === null || hariCoverRaw === "" ? undefined : num(hariCoverRaw),
      metode: body?.metode === "qris" ? "qris" : "manual",
      actor_id: admin.sub,
    });
  }, 201);
}
