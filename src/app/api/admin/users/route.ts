import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    const session = await requireAuth();
    const members = (await sheets.listUsers()).map(toMember);
    if (session.role === "admin") return members;
    // Member: read-only transparansi, tanpa field sensitif/admin-only.
    return members
      .filter((m) => m.statusAdmin === "active")
      .map((m) => ({
        id: m.id,
        namaLengkap: m.namaLengkap,
        email: m.email,
        statusAdmin: m.statusAdmin,
      }));
  }, 200, READ_CACHE_CONTROL);
}
