import { sheets } from "@/lib/apps-script";
import { runRoute } from "@/lib/api-response";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { generateTemporaryPassword } from "@/lib/qris";

export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const { id } = await ctx.params;
    const temporaryPassword = generateTemporaryPassword();
    const { hash, salt } = await hashPassword(temporaryPassword);
    await sheets.resetUserPassword(id, hash, salt, admin.sub);
    // Password sementara ditampilkan sekali ke admin (tidak disimpan plain di audit/log).
    return { id, temporaryPassword, mustChangePassword: true };
  });
}
