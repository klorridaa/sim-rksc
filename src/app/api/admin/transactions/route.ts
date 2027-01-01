import { sheets, toTransaction } from "@/lib/apps-script";
import { num, readJson, runRoute, str, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";

export async function GET(req: Request) {
  return runRoute(async () => {
    await requireAdmin();
    const url = new URL(req.url);
    const rows = await sheets.listTransactions({
      tipe: url.searchParams.get("tipe") ?? "semua",
      q: url.searchParams.get("q") ?? "",
    });
    return rows.map(toTransaction);
  }, 200, READ_CACHE_CONTROL);
}

export async function POST(req: Request) {
  return runRoute(async () => {
    const admin = await requireAdmin();
    const body = await readJson(req);
    const tipe = str(body?.tipe);
    const nominal = num(body?.nominal);
    if (tipe !== "masuk" && tipe !== "keluar") throw new ValidationError("Tipe transaksi tidak valid");
    if (nominal <= 0) throw new ValidationError("Nominal harus positif");

    const row = await sheets.createTransaction({
      tipe,
      kategori: str(body?.kategori) || "Lainnya",
      nominal,
      tanggal_iso: str(body?.tanggalISO) || new Date().toISOString(),
      keterangan: str(body?.keterangan),
      actor_id: admin.sub,
    });
    return toTransaction(row);
  }, 201);
}
