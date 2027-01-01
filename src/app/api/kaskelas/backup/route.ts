import { requireAdmin } from "@/lib/auth";
import { runRoute } from "@/lib/api-response";
import { exportKaskelasBackup } from "@/lib/kaskelas-repository";

export async function GET() {
  return runRoute(async () => {
    await requireAdmin();
    return exportKaskelasBackup();
  });
}
