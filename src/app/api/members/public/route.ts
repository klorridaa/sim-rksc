import { sheets } from "@/lib/apps-script";
import { runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import type { BillStatus, PublicMember } from "@/lib/app-types";

export async function GET() {
  return runRoute(async () => {
    await requireAuth();
    const [users, bills, settings] = await Promise.all([
      sheets.listUsers(),
      sheets.listBills(),
      sheets.getPublicSettings(),
    ]);
    const activePeriode = String(settings.periode_aktif || "");

    return users
      .filter((u) => u.role === "anggota" && u.status === "aktif")
      .map<PublicMember>((u) => {
        const userBills = bills.filter((b) => String(b.user_id) === String(u.id));
        const bill = activePeriode
          ? userBills.find((b) => String(b.periode) === activePeriode)
          : userBills[0];
        return {
          id: String(u.id),
          email: String(u.email),
          namaLengkap: String(u.nama),
          statusBayar: (bill?.status ?? "belum_bayar") as BillStatus,
        };
      });
  }, 200, READ_CACHE_CONTROL);
}
