import { sheets, toMember } from "@/lib/apps-script";
import { readJson, runRoute, str } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import type { SheetUserStatus } from "@/lib/sheets-contract";
import { ValidationError } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const status = str(body?.status) as SheetUserStatus;
    if (!["pending", "aktif", "ditolak"].includes(status)) throw new ValidationError("Status tidak valid");
    return toMember(await sheets.setUserStatus(id, status, admin.sub));
  });
}
