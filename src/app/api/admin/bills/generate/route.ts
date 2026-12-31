import { sheets } from "@/lib/apps-script";
import { readJson, runRoute, str } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    const tanggalISO = str(body?.tanggalISO) || new Date().toISOString();
    const periode = str(body?.periode) || tanggalISO.slice(0, 7).replace("-", "/");
    if (!/^\d{4}\/\d{2}$/.test(periode)) throw new Error("Format periode harus YYYY/MM");

    const [users, bills, settings] = await Promise.all([
      sheets.listUsers(),
      sheets.listBills(),
      sheets.getAdminSettings(),
    ]);
    const existing = new Set(
      bills.filter((b) => String(b.periode) === periode).map((b) => String(b.user_id))
    );

    let created = 0;
    for (const user of users) {
      if (user.role !== "anggota" || user.status !== "aktif" || existing.has(String(user.id))) continue;
      await sheets.createBill({
        userId: String(user.id),
        periode,
        nominal: Number(user.nominal_override) > 0 ? Number(user.nominal_override) : Number(settings.nominal_default),
        actor_id: admin.sub,
      });
      created++;
    }
    return { created, periode };
  });
}
