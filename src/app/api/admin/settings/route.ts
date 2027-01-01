import { sheets } from "@/lib/apps-script";
import { readJson, runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { verifyQrisCrc } from "@/lib/qris";
import type { SheetSettings } from "@/lib/sheets-contract";
import { ValidationError } from "@/lib/errors";

export async function GET() {
  return runRoute(async () => {
    await requireAdmin();
    return sheets.getAdminSettings();
  }, 200, READ_CACHE_CONTROL);
}

export function validatePatch(body: Record<string, unknown>): Partial<SheetSettings> {
  const patch: Partial<SheetSettings> = {};

  if (body.periode_tagihan !== undefined) {
    const v = String(body.periode_tagihan);
    if (v !== "mingguan" && v !== "bulanan") throw new ValidationError("periode_tagihan tidak valid");
    patch.periode_tagihan = v;
  }
  if (body.nominal_default !== undefined) {
    const n = Number(body.nominal_default);
    if (!Number.isFinite(n) || n < 0) throw new ValidationError("nominal_default tidak valid");
    patch.nominal_default = n;
  }
  if (body.qris_static !== undefined) {
    const v = String(body.qris_static).trim();
    if (v && !verifyQrisCrc(v)) throw new ValidationError("QRIS statis tidak valid (CRC tidak cocok)");
    patch.qris_static = v;
  }
  if (body.wa_aktif !== undefined) patch.wa_aktif = String(body.wa_aktif);
  if (body.periode_aktif !== undefined) patch.periode_aktif = String(body.periode_aktif);
  if (body.wa_numbers_json !== undefined) {
    const v = typeof body.wa_numbers_json === "string" ? body.wa_numbers_json : JSON.stringify(body.wa_numbers_json);
    try {
      const parsed = JSON.parse(v);
      if (!Array.isArray(parsed)) throw new ValidationError("bukan array");
    } catch {
      throw new ValidationError("wa_numbers_json tidak valid");
    }
    patch.wa_numbers_json = v;
  }

  return patch;
}

export async function PATCH(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    const patch = validatePatch(body);
    if (Object.keys(patch).length === 0) throw new ValidationError("Tidak ada setting yang diubah");
    return sheets.updateSettings(patch, admin.sub);
  });
}
