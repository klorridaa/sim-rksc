import { requireAdmin } from "@/lib/auth";
import { num, readJson, runRoute, str } from "@/lib/api-response";
import { updateKaskelasSettings } from "@/lib/kaskelas-repository";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    return updateKaskelasSettings(
      {
        kas_per_hari: num(body?.kas_per_hari),
        start_date: str(body?.start_date),
        end_date: str(body?.end_date),
        tahun_ajar: str(body?.tahun_ajar),
      },
      admin.sub
    );
  });
}
