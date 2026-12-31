import { sheets, toSettings } from "@/lib/apps-script";
import { runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    await requireAuth();
    // settings.getPublic tidak mengembalikan qris_static.
    return toSettings(await sheets.getPublicSettings());
  }, 200, READ_CACHE_CONTROL);
}
