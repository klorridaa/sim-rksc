import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/repository", () => {
  return {
    repository: {
      ensureCurrentPeriodBills: vi.fn(async () => ({ created: 0, periode: "2026-W53" })),
      summary_get: vi.fn(async () => ({
        saldo: 12500,
        total_masuk: 0,
        total_keluar: 0,
        periode_aktif: "",
        pending_verifikasi: 0,
        total_anggota: 0,
      })),
    },
  };
});

import { callAppsScript, toDashboard, toSettings } from "@/lib/apps-script";
import type { SheetSummary } from "@/lib/sheets-contract";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apps-script facade", () => {
  it("dispatch action ke repository", async () => {
    const data = await callAppsScript("summary.get", { foo: "bar" });
    expect(data.saldo).toBe(12500);
  });

  it("mapper public settings tidak menyertakan qris_static", () => {
    const mapped = toSettings({
      periode_tagihan: "bulanan",
      nominal_default: 2000,
      wa_aktif: "6281234500000",
      periode_aktif: "2026/12",
      wa_numbers_json: "[]",
    });
    expect(JSON.stringify(mapped)).not.toContain("qris_static");
    expect(mapped.waNumbers[0].nomor).toBe("6281234500000");
  });

  it("toDashboard petakan varian member dan admin tanpa qris_static", () => {
    const summary: SheetSummary = {
      saldo: 5000, total_masuk: 5000, total_keluar: 0,
      periode_aktif: "2026/12", pending_verifikasi: 1, total_anggota: 2,
    };
    const member = toDashboard({
      summary,
      bills: [{ id: "b1", user_id: "u1", periode: "2026/12", nominal: 2000, status: "lunas", kode_konfirmasi: "", waktu_klaim: "", created_at: "" }],
      settingsPublic: { periode_tagihan: "bulanan", nominal_default: 2000, wa_aktif: "6281234500000", periode_aktif: "2026/12", wa_numbers_json: "[]" },
      recentTransactions: [{ id: "t1", tipe: "masuk", kategori: "Iuran Kelas", nominal: 2000, tanggal_iso: "2026-12-31T00:00:00Z", keterangan: "Bayar", created_at: "" }],
    });
    expect("bills" in member && member.bills[0].nominal).toBe(2000);
    expect("recentTransactions" in member && member.recentTransactions[0].nominal).toBe(2000);
    expect(JSON.stringify(member)).not.toContain("qris_static");

    const admin = toDashboard({
      summary,
      recentTransactions: [{ id: "t1", tipe: "masuk", kategori: "Iuran Kelas", nominal: 2000, tanggal_iso: "2026-12-31T00:00:00Z", keterangan: "", created_at: "" }],
      pendingBillsCount: 1,
    });
    expect("recentTransactions" in admin && admin.recentTransactions[0].nominal).toBe(2000);
    expect("pendingBillsCount" in admin && admin.pendingBillsCount).toBe(1);
  });
});
