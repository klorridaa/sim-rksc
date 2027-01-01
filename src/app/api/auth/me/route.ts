import { sheets, toMember } from "@/lib/apps-script";
import { runRoute } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    const session = await requireAuth({ allowMustChangePassword: true });
    const row = await sheets.getUserById(session.sub);
    return {
      id: session.sub,
      role: session.role,
      email: session.email ?? row?.email ?? "",
      namaLengkap: row?.nama ?? "",
      nomorWa: row?.nomor_wa ?? "",
      nim: row?.nim ?? "",
      mustChangePassword: session.mustChangePassword === true,
      member: session.role === "member" && row ? toMember(row) : null,
    };
  });
}
