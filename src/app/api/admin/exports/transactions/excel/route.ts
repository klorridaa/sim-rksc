import { apiErr } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";
import type { Transaction } from "@/lib/app-types";

async function getTransactionsFromBody(req: Request): Promise<Transaction[]> {
  const body = await req.json().catch(() => null);
  const list = (body && Array.isArray(body.transactions) ? body.transactions : []) as Transaction[];
  return list
    .map((t) => ({
      id: String(t.id ?? ""),
      tipe: t.tipe,
      kategori: String(t.kategori ?? ""),
      nominal: Number(t.nominal ?? 0),
      tanggalISO: String(t.tanggalISO ?? ""),
      keterangan: String(t.keterangan ?? ""),
    }))
    .filter((t) => t.id.length > 0);
}

export async function POST(req: Request) {
  try {
    await requireAdmin();

    // Excel generation server-side to avoid bundling node-only deps in client.
    const transactions = await getTransactionsFromBody(req);

    type WorksheetLike = {
      columns: unknown;
      addRows: (rows: Array<Record<string, unknown>>) => void;
    };
    type WorkbookLike = {
      addWorksheet: (name: string) => WorksheetLike;
      xlsx: { writeBuffer: () => Promise<ArrayBuffer> };
    };

    const ExcelJS = (await import("exceljs")) as unknown as { default: { Workbook: new () => WorkbookLike } };
    const workbook = new ExcelJS.default.Workbook();
    const sheet = workbook.addWorksheet("Transaksi");

    sheet.columns = [
      { header: "Tanggal", key: "tanggal", width: 22 },
      { header: "Tipe", key: "tipe", width: 10 },
      { header: "Kategori", key: "kategori", width: 22 },
      { header: "Nominal", key: "nominal", width: 12 },
      { header: "Keterangan", key: "keterangan", width: 28 },
    ];

    const rows = transactions.map((t) => ({
      tanggal: t.tanggalISO ? new Date(t.tanggalISO).toLocaleString("id-ID") : "",
      tipe: t.tipe,
      kategori: t.kategori,
      nominal: t.nominal,
      keterangan: t.keterangan,
    }));

    sheet.addRows(rows);
    const buffer = await workbook.xlsx.writeBuffer();

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename=transaksi.xlsx`,
      },
    });
  } catch (e) {
    return apiErr(e);
  }
}
