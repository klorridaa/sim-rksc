import { describe, expect, it } from "vitest";

import type { Bill } from "@/lib/app-types";
import { computeWeeklyRecap } from "@/lib/weekly-bills";

describe("weekly bills helper", () => {
  it("computeWeeklyRecap: belum bayar minggu ini dan tunggakan minggu lalu", () => {
    const weekCodes = ["2026-W51", "2026-W52", "2026-W53"];
    const mingguIniCode = "2026-W53";

    const bills: Bill[] = [
      {
        id: "b1",
        memberId: "u1",
        periode: { label: "2026-W51" },
        namaPeriode: "Periode 2026-W51",
        nominal: 2000,
        status: "belum_bayar",
      },
      {
        id: "b2",
        memberId: "u1",
        periode: { label: "2026-W52" },
        namaPeriode: "Periode 2026-W52",
        nominal: 2000,
        status: "lunas",
      },
      {
        id: "b3",
        memberId: "u1",
        periode: { label: "2026-W53" },
        namaPeriode: "Periode 2026-W53",
        nominal: 2000,
        status: "belum_bayar",
      },
    ];

    const recap = computeWeeklyRecap({ bills, weekCodes, mingguIniCode, nominalDefault: 2000 });

    expect(recap.belumBayarMingguIni).toBe(true);
    expect(recap.adaTunggakan).toBe(true);
    expect(recap.tunggakanMinggu).toBe(1);
    expect(recap.tunggakanTotal).toBe(2000);

    expect(recap.cells.map((c) => c.status)).toEqual(["belum_bayar", "lunas", "belum_bayar"]);
  });
});
