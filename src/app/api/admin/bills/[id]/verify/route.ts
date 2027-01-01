import { sheets, toBill } from "@/lib/apps-script";
import { readJson, runRoute, str } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const action = str(body?.action);
    if (action !== "approve" && action !== "reject") throw new ValidationError("Aksi verifikasi tidak valid");
    return toBill(await sheets.verifyBill(id, action, admin.sub));
  });
}
