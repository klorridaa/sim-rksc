import type { Bill, BillStatus } from "@/lib/app-types";

export type WeeklyCell = {
  periodeCode: string;
  status: BillStatus;
  nominal: number;
  billId?: string;
};

export type WeeklyMemberRecap = {
  cells: WeeklyCell[];
  belumBayarMingguIni: boolean;
  adaTunggakan: boolean;
  tunggakanMinggu: number;
  tunggakanTotal: number;
};

export function statusOrDefault(bill: Bill | undefined): BillStatus {
  return (bill?.status ?? "belum_bayar") as BillStatus;
}

export function nominalOrDefault(bill: Bill | undefined, nominalDefault = 0): number {
  const v = Number(bill?.nominal ?? nominalDefault);
  return Number.isFinite(v) ? v : 0;
}

export function getWeeklyCellForPeriode(bills: Bill[], periodeCode: string, nominalDefault = 0): WeeklyCell {
  const bill = bills.find((b) => b.periode?.label === periodeCode);
  return {
    periodeCode,
    status: statusOrDefault(bill),
    nominal: nominalOrDefault(bill, nominalDefault),
    billId: bill?.id,
  };
}

// Tunggakan = status === "belum_bayar" untuk minggu sebelum minggu aktif (mingguIniCode).
export function computeWeeklyRecap(params: {
  bills: Bill[];
  weekCodes: string[];
  mingguIniCode: string;
  nominalDefault?: number;
}): WeeklyMemberRecap {
  const { bills, weekCodes, mingguIniCode, nominalDefault = 0 } = params;

  const cells = weekCodes.map((code) => getWeeklyCellForPeriode(bills, code, nominalDefault));

  const mingguIniCell = cells.find((c) => c.periodeCode === mingguIniCode);
  const belumBayarMingguIni = mingguIniCell?.status === "belum_bayar";

  const considered = cells.filter((c) => c.periodeCode !== mingguIniCode);
  const tunggakanMinggu = considered.reduce((acc, c) => acc + (c.status === "belum_bayar" ? 1 : 0), 0);
  const tunggakanTotal = considered.reduce((acc, c) => acc + (c.status === "belum_bayar" ? c.nominal : 0), 0);
  const adaTunggakan = tunggakanMinggu > 0;

  return { cells, belumBayarMingguIni, adaTunggakan, tunggakanMinggu, tunggakanTotal };
}

export function formatWaPenunggak(params: {
  mingguIniCode: string;
  belumBayarMingguIni: Array<{ nama: string }>;
  adaTunggakan: Array<{ nama: string; tunggakanMinggu: number; tunggakanTotal: number }>;
}): string {
  const { mingguIniCode, belumBayarMingguIni, adaTunggakan } = params;

  const lines: string[] = [];
  lines.push(`Halo Admin, daftar penunggak kas mingguan (${mingguIniCode})`);
  lines.push("");

  if (belumBayarMingguIni.length) {
    lines.push(`Belum bayar minggu ini:`);
    lines.push(belumBayarMingguIni.map((x) => `- ${x.nama}`).join("\n"));
  } else {
    lines.push("Belum bayar minggu ini: (nihil)");
  }
  lines.push("");

  if (adaTunggakan.length) {
    lines.push(`Tunggakan minggu lalu:`);
    lines.push(
      adaTunggakan
        .map((x) => `- ${x.nama} (${x.tunggakanMinggu} minggu, Rp ${x.tunggakanTotal.toLocaleString("id-ID")})`)
        .join("\n")
    );
  } else {
    lines.push("Tunggakan minggu lalu: (nihil)");
  }

  return lines.join("\n");
}
