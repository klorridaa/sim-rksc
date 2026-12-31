import { sheets, toDashboard } from "@/lib/apps-script";
import { READ_CACHE_CONTROL, runRoute } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    const session = await requireAuth();
    return toDashboard(await sheets.getDashboard(session.role === "member" ? session.sub : undefined));
  }, 200, READ_CACHE_CONTROL);
}
