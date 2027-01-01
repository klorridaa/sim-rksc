import { sheets } from "@/lib/apps-script";
import { readJson, runRoute, str } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { normalizePeriodeCode, parsePeriode } from "@/lib/period";
import { ValidationError } from "@/lib/errors";

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    const tanggalISO = str(body?.tanggalISO) || new Date().toISOString();
    const periodeRaw = str(body?.periode) || tanggalISO.slice(0, 7).replace("-", "/");
    const periode = normalizePeriodeCode(periodeRaw);
    const parsed = parsePeriode(periode);
    if (parsed.kind === "unknown") throw new ValidationError("Format periode harus YYYY/MM atau YYYY-Www");

    return sheets.generateBills(periode, admin.sub);
  });
}
