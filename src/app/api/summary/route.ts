import { sheets, toSummary } from "@/lib/apps-script";
import { runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    await requireAuth();
    return toSummary(await sheets.getSummary());
  }, 200, READ_CACHE_CONTROL);
}
