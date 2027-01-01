import { requireAdmin } from "@/lib/auth";
import { readJson, runRoute, str } from "@/lib/api-response";
import { createKaskelasStudent } from "@/lib/kaskelas-repository";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    return createKaskelasStudent(
      { nama: str(body?.nama), nis: str(body?.nis), aktif: body?.aktif !== false },
      admin.sub
    );
  }, 201);
}
