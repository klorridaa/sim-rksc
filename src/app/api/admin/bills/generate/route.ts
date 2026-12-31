import { sheets } from "@/lib/apps-script";
import { readJson, runRoute, str } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { normalizePeriodeCode, parsePeriode } from "@/lib/period";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    const tanggalISO = str(body?.tanggalISO) || new Date().toISOString();
    const periodeRaw = str(body?.periode) || tanggalISO.slice(0, 7).replace("-", "/");
    const periode = normalizePeriodeCode(periodeRaw);
    const parsed = parsePeriode(periode);
    if (parsed.kind === "unknown") throw new Error("Format periode harus YYYY/MM atau YYYY-Www");

    const [users, bills] = await Promise.all([
      sheets.listUsers(),
      sheets.listBills(),
    ]);
    const existing = new Set(bills.filter((b) => String(b.periode) === periode).map((b) => String(b.user_id)));

    let created = 0;
    for (const user of users) {
      if (user.role !== "anggota" || user.status !== "aktif" || existing.has(String(user.id))) continue;
      await sheets.createBill({
        userId: String(user.id),
        periode,
        ...(Number(user.nominal_override) > 0 ? { nominal: Number(user.nominal_override) } : {}),
        actor_id: admin.sub,
      });
      created++;
    }
    return { created, periode };
  });
}
