import { requireAdmin } from "@/lib/auth";
import { num, readJson, runRoute, str } from "@/lib/api-response";
import { createKaskelasWithdrawal } from "@/lib/kaskelas-repository";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    return createKaskelasWithdrawal({
      tanggal: str(body?.tanggal),
      jumlah: num(body?.jumlah),
      alasan: str(body?.alasan),
      dibuat_oleh: str(body?.dibuat_oleh),
      actor_id: admin.sub,
    });
  }, 201);
}
