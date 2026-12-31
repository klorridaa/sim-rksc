import { sheets, toBill } from "@/lib/apps-script";
import { runRoute } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    const session = await requireAuth();
    const rows = await sheets.getBillsByUser(session.sub);
    return rows
      .map(toBill)
      .sort((a, b) => b.periode.label.localeCompare(a.periode.label));
  });
}
