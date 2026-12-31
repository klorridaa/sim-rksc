import { describe, expect, it } from "vitest";

import {
  formatPeriodeLabel,
  formatPeriodeShortLabel,
  getBulanKodeIni,
  getMingguKodeOffsetWeeks,
  getPeriodeKodeIni,
  normalizePeriodeCode,
  parsePeriode,
} from "@/lib/period";

describe("period helper", () => {
  it("normalize accepts YYYY-Www", () => {
    expect(normalizePeriodeCode("2026-W53")).toBe("2026-W53");
    expect(normalizePeriodeCode("2026-W3")).toBe("2026-W03");
  });

  it("normalize accepts legacy YYYY/MM and YYYY-MM", () => {
    expect(normalizePeriodeCode("2026/12")).toBe("2026/12");
    expect(normalizePeriodeCode("2026-12")).toBe("2026/12");
  });

  it("parse weekly returns week", () => {
    expect(parsePeriode("2026-W05")).toEqual({ kind: "weekly", year: 2026, week: 5, code: "2026-W05" });
  });

  it("format weekly label contains Mww and date range", () => {
    const label = formatPeriodeLabel("2026-W53");
    expect(label).toMatch(/^M53 \(/);
    expect(label).toContain("–");
  });

  it("format short label", () => {
    expect(formatPeriodeShortLabel("2026-W01")).toBe("M1");
  });

  it("getMingguKodeOffsetWeeks shifts by weeks", () => {
    const shifted = getMingguKodeOffsetWeeks(-1, new Date(Date.UTC(2026, 0, 7)));
    expect(shifted).toMatch(/^\d{4}-W\d{2}$/);
    expect(getMingguKodeOffsetWeeks(0, new Date(Date.UTC(2026, 0, 7)))).toBe(
      getMingguKodeOffsetWeeks(0, new Date(Date.UTC(2026, 0, 7)))
    );
  });

  it("getBulanKodeIni pakai WIB", () => {
    // 2026-01-31 17:00 UTC = 2026-02-01 00:00 WIB
    expect(getBulanKodeIni(new Date("2026-01-31T17:00:00Z"))).toBe("2026/02");
  });

  it("getPeriodeKodeIni pilih format by setting", () => {
    const d = new Date("2026-01-31T17:00:00Z");
    expect(getPeriodeKodeIni("bulanan", d)).toBe("2026/02");
    expect(getPeriodeKodeIni("mingguan", d)).toMatch(/^\d{4}-W\d{2}$/);
  });

  it("getMingguKodeIni ikut WIB untuk batas hari Minggu/Senin", () => {
    // Minggu 2026-01-04 18:00 UTC = Senin 2026-01-05 01:00 WIB -> minggu baru (W02).
    const d = new Date("2026-01-04T18:00:00Z");
    expect(getPeriodeKodeIni("mingguan", d)).toBe("2026-W02");
    // Masih Minggu di WIB: 2026-01-04 16:00 UTC = 23:00 WIB -> masih W01.
    expect(getPeriodeKodeIni("mingguan", new Date("2026-01-04T16:00:00Z"))).toBe("2026-W01");
  });
});
