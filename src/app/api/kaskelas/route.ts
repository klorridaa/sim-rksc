import { requireAuth } from "@/lib/auth";
import { READ_CACHE_CONTROL, runRoute } from "@/lib/api-response";
import { getKaskelasSnapshot } from "@/lib/kaskelas-repository";

export async function GET() {
  return runRoute(async () => {
    await requireAuth();
    return getKaskelasSnapshot();
  }, 200, READ_CACHE_CONTROL);
}
