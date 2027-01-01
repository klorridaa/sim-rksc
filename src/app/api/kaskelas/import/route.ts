import { requireAdmin } from "@/lib/auth";
import { readJson, runRoute } from "@/lib/api-response";
import { importKaskelasBackup } from "@/lib/kaskelas-repository";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    await importKaskelasBackup(body, admin.sub);
    return { imported: true };
  });
}
