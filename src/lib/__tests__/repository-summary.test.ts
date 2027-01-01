import { describe, expect, it } from "vitest";

import { computeSummary } from "@/lib/repository";

describe("computeSummary", () => {
  it("mengabaikan transaksi voided dari saldo/total", () => {
    const summary = computeSummary({
      users: [
        { id: "u1", nim: "1", nama: "A", email: "a@x.test", pin_hash: "", salt: "", password_hash: "", role: "anggota", status: "aktif", nomor_wa: "", nominal_override: 0, created_at: "" },
      ],
      bills: [],
      transactions: [
        { id: "t1", tipe: "masuk", kategori: "Kas", nominal: 10000, tanggal_iso: "2027-01-01", keterangan: "ok", created_at: "" },
        { id: "t2", tipe: "masuk", kategori: "Kas", nominal: 5000, tanggal_iso: "2027-01-02", keterangan: "voided", created_at: "", voided_at: "2027-01-03", void_reason: "salah" },
        { id: "t3", tipe: "keluar", kategori: "Keluar", nominal: 2000, tanggal_iso: "2027-01-02", keterangan: "out", created_at: "" },
        { id: "t4", tipe: "keluar", kategori: "Keluar", nominal: 1000, tanggal_iso: "2027-01-02", keterangan: "voided out", created_at: "", voided_at: "2027-01-03" },
      ],
      settings: { periode_tagihan: "mingguan", nominal_default: 2000, qris_static: "", wa_aktif: "", periode_aktif: "2027-W01", wa_numbers_json: "[]" },
    });

    expect(summary.total_masuk).toBe(10000);
    expect(summary.total_keluar).toBe(2000);
    expect(summary.saldo).toBe(8000);
    expect(summary.total_anggota).toBe(1);
  });
});
