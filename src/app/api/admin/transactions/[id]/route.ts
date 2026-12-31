import { sheets } from "@/lib/apps-script";
import { runRoute } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    return sheets.removeTransaction(id, admin.sub);
  });
}
