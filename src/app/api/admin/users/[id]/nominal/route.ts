import { sheets, toMember } from "@/lib/apps-script";
import { num, readJson, runRoute } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const override = body?.nominalOverride === null || body?.nominalOverride === undefined
      ? null
      : num(body.nominalOverride);
    if (override !== null && override < 0) throw new ValidationError("Nominal override tidak valid");
    return toMember(await sheets.setUserNominal(id, override, admin.sub));
  });
}
