import { requireAdmin } from "@/lib/auth";
import { readJson, runRoute, str } from "@/lib/api-response";
import { deleteKaskelasStudent, updateKaskelasStudent } from "@/lib/kaskelas-repository";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const body = await readJson(req);
    const patch: { nama?: string; nis?: string; aktif?: boolean } = {};
    if (body.nama !== undefined) patch.nama = str(body.nama);
    if (body.nis !== undefined) patch.nis = str(body.nis);
    if (body.aktif !== undefined) patch.aktif = body.aktif === true;
    return updateKaskelasStudent(id, patch, admin.sub);
  });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    return deleteKaskelasStudent(id, admin.sub);
  });
}
