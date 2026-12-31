import { sheets } from "@/lib/apps-script";
import { runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    await requireAdmin();
    return sheets.listAudit();
  }, 200, READ_CACHE_CONTROL);
}
