import { afterEach, describe, expect, it, vi } from "vitest";

import { ConfigError, callAppsScript, toDashboard, toSettings } from "@/lib/apps-script";
import type { SheetSummary } from "@/lib/sheets-contract";

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.APPS_SCRIPT_URL;
  delete process.env.APPS_SCRIPT_SECRET;
});

describe("apps-script client", () => {
  it("wajib APPS_SCRIPT_URL dan APPS_SCRIPT_SECRET", async () => {
    await expect(callAppsScript("summary.get")).rejects.toThrow(ConfigError);
  });

  it("kirim { secret, action, payload } dan kembalikan data", async () => {
    process.env.APPS_SCRIPT_URL = "https://script.google.com/macros/s/test/exec";
    process.env.APPS_SCRIPT_SECRET = "rahasia";
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://script.google.com/macros/s/test/exec");
      expect(init.method).toBe("POST");
      return Response.json({ ok: true, data: { saldo: 12500 } });
    });
    vi.stubGlobal("fetch", fetchMock);

    const data = await callAppsScript("summary.get", { foo: "bar" });
    expect(data).toEqual({ saldo: 12500 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const init = fetchMock.mock.calls[0][1];
    expect(JSON.parse(String(init.body))).toEqual({
      secret: "rahasia",
      action: "summary.get",
      payload: { foo: "bar" },
    });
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
    });
    expect("bills" in member && member.bills[0].nominal).toBe(2000);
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
