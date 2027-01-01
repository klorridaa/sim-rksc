import { describe, expect, it } from "vitest";
import {
  alignToWorkingDayISO,
  buildDailyStatusMatrix,
  buildKasTrendData,
  buildRecapData,
  buildWeeklyStatusMatrix,
  calculateCoverageISO,
  countWorkingDaysISO,
  expandWorkingDaysISO,
  validateKaskelasSettings,
  type KasPayment,
  type KaskelasSettings,
  type KaskelasStudent,
} from "@/lib/kaskelas-logic";

const settings: KaskelasSettings = {
  kas_per_hari: 1000,
  start_date: "2025-11-10", // Senin
  end_date: "2025-11-21", // Jumat (2 minggu = 10 hari kerja)
  tahun_ajar: "2025",
};

const students: KaskelasStudent[] = [
  { id: "STD-1", nama: "Aditia", nis: "1", aktif: true, tanggal_daftar: "2025-11-10" },
  { id: "STD-2", nama: "Bilqis", nis: "2", aktif: true, tanggal_daftar: "2025-11-10" },
];

const payments: KasPayment[] = [
  {
    id: "KAS-1",
    student_id: "STD-1",
    tanggal_bayar: "2025-11-10",
    jumlah: 5000, // lumpsum 5 hari
    metode: "manual",
    cover_dari: "2025-11-10",
    cover_sampai: "2025-11-14",
    hari_cover: 5,
    created_at: "2025-11-10T00:00:00.000Z",
  },
];

describe("kaskelas-logic", () => {
  it("menghitung hari kerja Senin–Jumat dan melewati weekend", () => {
    expect(countWorkingDaysISO("2025-11-10", "2025-11-21")).toBe(10);
    expect(alignToWorkingDayISO("2025-11-15")).toBe("2025-11-17"); // Sabtu -> Senin
    expect(expandWorkingDaysISO("2025-11-14", 3)).toEqual({ from: "2025-11-14", to: "2025-11-18" });
  });

  it("menutup hari kas lanjutan dari cover terakhir", () => {
    const next = calculateCoverageISO({
      studentId: "STD-1",
      tanggalBayar: "2025-11-20",
      hariCover: 2,
      payments,
      settings,
    });
    expect(next).toEqual({ coverDari: "2025-11-17", coverSampai: "2025-11-18" });
  });

  it("membangun rekap tunggakan dan status sesuai pembayaran", () => {
    const recap = buildRecapData({ students, payments, settings, todayISO: "2025-11-21" });
    const aditia = recap.find((r) => r.studentId === "STD-1")!;
    const bilqis = recap.find((r) => r.studentId === "STD-2")!;
    expect(aditia.paidDays).toBe(5);
    expect(aditia.outstandingDays).toBe(5);
    expect(aditia.outstandingAmount).toBe(5000);
    expect(aditia.status).toBe("menunggak");
    expect(bilqis.status).toBe("belum_bayar");
    expect(bilqis.outstandingAmount).toBe(10000);
  });

  it("membangun matriks harian & mingguan interaktif", () => {
    const daily = buildDailyStatusMatrix({ students, payments, settings, todayISO: "2025-11-21" });
    expect(daily.dates).toHaveLength(10);
    expect(daily.rows[0].cells.filter((c) => c.status === "lunas")).toHaveLength(5);
    const weekly = buildWeeklyStatusMatrix({ students, payments, settings, todayISO: "2025-11-21" });
    expect(weekly.weeks).toHaveLength(2);
    expect(weekly.rows[0].cells[0].status).toBe("lunas");
    expect(weekly.rows[0].cells[1].status).toBe("belum");
  });

  it("membangun tren 7 pembayaran terakhir & validasi pengaturan", () => {
    expect(buildKasTrendData(payments)).toEqual([{ label: "10 Nov", tanggal: "2025-11-10", masuk: 5000, keluar: 0 }]);
    expect(buildKasTrendData([
      { id: "p1", student_id: "s1", tanggal_bayar: "2026-01-01", jumlah: 2000, metode: "manual", cover_dari: "2026-01-01", cover_sampai: "2026-01-01", hari_cover: 1, created_at: "" },
      { id: "p2", student_id: "s2", tanggal_bayar: "2026-01-01", jumlah: 2000, metode: "manual", cover_dari: "2026-01-01", cover_sampai: "2026-01-01", hari_cover: 1, created_at: "" },
      { id: "p3", student_id: "s1", tanggal_bayar: "2025-12-31", jumlah: 1000, metode: "manual", cover_dari: "2025-12-31", cover_sampai: "2025-12-31", hari_cover: 1, created_at: "" },
    ], [
      { id: "w1", tanggal: "2026-01-01", jumlah: 500, alasan: "beli", dibuat_oleh: "admin", created_at: "" },
    ])).toEqual([
      { label: "31 Des", tanggal: "2025-12-31", masuk: 1000, keluar: 0 },
      { label: "01 Jan", tanggal: "2026-01-01", masuk: 4000, keluar: 500 },
    ]);
    expect(validateKaskelasSettings({ ...settings, end_date: "2025-01-01" })).toBe("Tanggal akhir tidak boleh sebelum tanggal mulai");
    expect(validateKaskelasSettings(settings)).toBeNull();
  });
});
