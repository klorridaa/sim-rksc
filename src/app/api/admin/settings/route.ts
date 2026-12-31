import { sheets } from "@/lib/apps-script";
import { readJson, runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import type { SheetSettings } from "@/lib/sheets-contract";

const EDITABLE_KEYS: Array<keyof SheetSettings> = [
  "periode_tagihan",
  "nominal_default",
  "qris_static",
  "wa_aktif",
  "periode_aktif",
  "wa_numbers_json",
];

export async function GET() {
  return runRoute(async () => {
    await requireAdmin();
    return sheets.getAdminSettings();
  }, 200, READ_CACHE_CONTROL);
}

export async function PATCH(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    const patch: Partial<SheetSettings> = {};
    for (const key of EDITABLE_KEYS) {
      if (body[key] !== undefined) {
        (patch as Record<string, unknown>)[key] = body[key];
      }
    }
    if (Object.keys(patch).length === 0) throw new Error("Tidak ada setting yang diubah");
    return sheets.updateSettings(patch, admin.sub);
  });
}
