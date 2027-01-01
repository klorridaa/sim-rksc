import { sheets } from "@/lib/apps-script";
import { toNumberOrZero } from "@/lib/format";
import { runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAuth } from "@/lib/auth";
import type { BillStatus, PublicMember } from "@/lib/app-types";
import { listMingguKodeTerakhir, normalizePeriodeCode, parsePeriode } from "@/lib/period";

export async function GET() {
  return runRoute(async () => {
    await requireAuth();
    const [users, bills, settings] = await Promise.all([
      sheets.listUsers(),
      sheets.listBills(),
      sheets.getPublicSettings(),
    ]);

    const isWeekly = settings.periode_tagihan === "mingguan";
    const mingguIniCode = isWeekly ? normalizePeriodeCode(settings.periode_aktif) : "";
    const mingguIniParsed = parsePeriode(mingguIniCode);
    const weekCodes =
      isWeekly && mingguIniParsed.kind === "weekly" ? listMingguKodeTerakhir(mingguIniCode, 6) : [];

    const activePeriode = String(settings.periode_aktif || "");

    const anggota = users.filter((u) => u.role === "anggota" && u.status === "aktif");

    const members = anggota.map<PublicMember>((u) => {
      const userBills = bills.filter((b) => String(b.user_id) === String(u.id));

      const billActive = activePeriode ? userBills.find((b) => String(b.periode) === activePeriode) : userBills[0];
      const statusBayar = (billActive?.status ?? "belum_bayar") as BillStatus;

      if (!isWeekly || !weekCodes.length || !mingguIniCode) {
        return {
          id: String(u.id),
          nim: String(u.nim ?? ""),
          namaLengkap: String(u.nama),
          statusBayar,
        };
      }

      const nominalDefault = toNumberOrZero(settings.nominal_default);
      const mingguan = weekCodes.map((code) => {
        const bill = userBills.find((b) => String(b.periode) === code);
        return {
          periodeCode: code,
          status: (bill?.status ?? "belum_bayar") as BillStatus,
          nominal: toNumberOrZero(bill?.nominal ?? nominalDefault),
        };
      });

      return {
        id: String(u.id),
        nim: String(u.nim ?? ""),
        namaLengkap: String(u.nama),
        statusBayar: mingguan.find((m) => m.periodeCode === mingguIniCode)?.status ?? statusBayar,
        mingguan,
      };
    });

    return { weekCodes, members };
  }, 200, READ_CACHE_CONTROL);
}
