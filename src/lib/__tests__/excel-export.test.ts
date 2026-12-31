import { describe, it, expect, vi } from "vitest";

vi.mock("@/lib/auth", () => {
  return {
    requireAdmin: async () => ({
      sub: "admin-1",
      role: "admin",
      iat: 0,
      exp: 9999999999,
    }),
  };
});

const routePromise = import("@/app/api/admin/exports/transactions/excel/route");

async function getWorksheet(buffer: ArrayBuffer) {
  const mod = await import("exceljs");

  type CellLike = { value: unknown };
  type RowLike = { getCell: (n: number) => CellLike };
  type WorksheetLike = { rowCount: number; getRow: (n: number) => RowLike };
  type WorkbookLike = {
    xlsx: { load: (buf: Buffer) => Promise<void> };
    getWorksheet: (name: string) => WorksheetLike;
  };

  const { Workbook } = mod as unknown as { Workbook: new () => WorkbookLike };
  const wb = new Workbook();
  const buf = Buffer.from(new Uint8Array(buffer));
  await wb.xlsx.load(buf);
  return wb.getWorksheet("Transaksi");
}

describe("admin excel export", () => {
  it("returns valid xlsx with header when transactions empty", async () => {
    const { POST } = await routePromise;

    const req = new Request("http://localhost/api/admin/exports/transactions/excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactions: [] }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type") || "").toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    expect(res.headers.get("Content-Disposition") || "").toContain("transaksi.xlsx");

    const buf = await res.arrayBuffer();
    const ws = await getWorksheet(buf);

    const headerRow = ws.getRow(1);
    expect(headerRow.getCell(1).value).toBe("Tanggal");
    expect(headerRow.getCell(2).value).toBe("Tipe");
    expect(headerRow.getCell(3).value).toBe("Kategori");
    expect(headerRow.getCell(4).value).toBe("Nominal");
    expect(headerRow.getCell(5).value).toBe("Keterangan");

    expect(ws.rowCount).toBeGreaterThanOrEqual(1);
    const v = ws.getRow(2).getCell(1).value;
    expect(v === undefined || v === null).toBe(true);
  });

  it("returns valid xlsx with one transaction row", async () => {
    const { POST } = await routePromise;

    const transactions = [
      {
        id: "tx-1",
        tipe: "masuk",
        kategori: "Iuran Kelas",
        nominal: 25000,
        tanggalISO: "2026-12-01T00:00:00.000Z",
        keterangan: "Test",
      },
    ];

    const req = new Request("http://localhost/api/admin/exports/transactions/excel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transactions }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const buf = await res.arrayBuffer();
    const ws = await getWorksheet(buf);

    const row2 = ws.getRow(2);
    expect(row2.getCell(2).value).toBe("masuk");
    expect(row2.getCell(3).value).toBe("Iuran Kelas");
    expect(row2.getCell(4).value).toBe(25000);
    expect(row2.getCell(5).value).toBe("Test");
  });
});
