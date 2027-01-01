import { requireAdmin } from "@/lib/auth";
import { runRoute } from "@/lib/api-response";
import { resetKaskelasData } from "@/lib/kaskelas-repository";

export async function POST() {
  return runRoute(async () => {
    const admin = await requireAdmin();
    await resetKaskelasData(admin.sub);
    return { reset: true };
  });
}
