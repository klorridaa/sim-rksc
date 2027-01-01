// Logika murni KasKelas (port dari xDzaky/KasKelas, tanpa localStorage).
// Semua tanggal memakai ISO "YYYY-MM-DD" (kalender, non-TZ) agar stabil di WIB/UTC.

export type KaskelasSettings = {
  kas_per_hari: number;
  start_date: string;
  end_date: string;
  tahun_ajar: string;
  mode_periode?: "harian" | "mingguan";
};

export type KaskelasStudent = {
  id: string;
  nama: string;
  nis: string;
  aktif: boolean;
  tanggal_daftar: string;
  user_id?: string;
};

export type KasPayment = {
  id: string;
  student_id: string;
  tanggal_bayar: string;
  jumlah: number;
  metode: "manual" | "qris";
  cover_dari: string;
  cover_sampai: string;
  hari_cover: number;
  bill_id?: string;
  created_at: string;
};

export type KaskelasWithdrawal = {
  id: string;
  tanggal: string;
  jumlah: number;
  alasan: string;
  dibuat_oleh: string;
  actor_id?: string;
  created_at: string;
};

export type StudentStatus = "periode_belum_diatur" | "belum_bayar" | "menunggak" | "up_to_date" | "bayar_di_muka";

export type RecapItem = {
  studentId: string;
  nama: string;
  nis: string;
  aktif: boolean;
  totalBayar: number;
  paidDays: number;
  outstandingDays: number;
  outstandingAmount: number;
  coverSampai: string | null;
  status: StudentStatus;
  badgeText: string;
  badgeTone: "rose" | "emerald" | "slate";
  dateLabel: string;
  dateValue: string;
  detailDescription: string;
  progress: number;
};

export type StatusCell = {
  date: string;
  status: "lunas" | "belum" | "akan_datang";
};

export type StatusMatrixRow = {
  studentId: string;
  nama: string;
  nis: string;
  cells: StatusCell[];
  paidDays: number;
  outstandingDays: number;
  outstandingAmount: number;
  coverSampai: string | null;
};

export type KasTrendPoint = { label: string; tanggal: string; masuk: number; keluar: number };

export const DEFAULT_KASKELAS_SETTINGS: KaskelasSettings = {
  kas_per_hari: 1000,
  start_date: "",
  end_date: "",
  tahun_ajar: "2025",
  mode_periode: "harian",
};

export function todayWibISO(now = new Date()): string {
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

function toUtcNoon(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12));
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function fromUtcNoon(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function shiftDays(iso: string, delta: number): string {
  const d = toUtcNoon(iso);
  if (!d) return iso;
  d.setUTCDate(d.getUTCDate() + delta);
  return fromUtcNoon(d);
}

export function isWorkingDayISO(iso: string): boolean {
  const d = toUtcNoon(iso);
  if (!d) return false;
  const day = d.getUTCDay();
  return day >= 1 && day <= 5;
}

export function alignToWorkingDayISO(iso: string): string {
  const d = toUtcNoon(iso);
  if (!d) return iso;
  const day = d.getUTCDay();
  if (day === 6) return shiftDays(iso, 2);
  if (day === 0) return shiftDays(iso, 1);
  return iso;
}

export function nextWorkingDayISO(iso: string): string {
  return alignToWorkingDayISO(shiftDays(iso, 1));
}

export function countWorkingDaysISO(startISO: string, endISO: string): number {
  const start = toUtcNoon(startISO);
  const end = toUtcNoon(endISO);
  if (!start || !end || end < start) return 0;
  let total = 0;
  const cursor = new Date(start);
  while (cursor <= end) {
    if (isWorkingDayISO(fromUtcNoon(cursor))) total += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return total;
}

export function workingDaysBetweenISO(fromISO: string, toISO: string): number {
  return countWorkingDaysISO(fromISO, toISO);
}

export function listWorkingDaysISO(startISO: string, endISO: string, limit = 120): string[] {
  const start = toUtcNoon(startISO);
  const end = toUtcNoon(endISO);
  if (!start || !end || end < start) return [];
  const result: string[] = [];
  const cursor = new Date(start);
  while (cursor <= end && result.length < limit) {
    const iso = fromUtcNoon(cursor);
    if (isWorkingDayISO(iso)) result.push(iso);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return result;
}

export function expandWorkingDaysISO(startISO: string, totalDays: number): { from: string; to: string } {
  const aligned = alignToWorkingDayISO(startISO);
  if (totalDays <= 1) return { from: aligned, to: aligned };
  const days = listWorkingDaysISO(aligned, shiftDays(aligned, totalDays * 3 + 10), totalDays);
  return {
    from: days[0] ?? aligned,
    to: days[days.length - 1] ?? aligned,
  };
}

export function weekStartISO(iso: string): string {
  const d = toUtcNoon(iso);
  if (!d) return iso;
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() - day + 1);
  return fromUtcNoon(d);
}

export function countWeeksISO(startISO: string, endISO: string): number {
  const start = toUtcNoon(weekStartISO(startISO));
  const end = toUtcNoon(weekStartISO(endISO));
  if (!start || !end || end < start) return 0;
  const diffDays = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Math.floor(diffDays / 7) + 1;
}

export function getExpectedWorkingDays(settings: KaskelasSettings, todayISO = todayWibISO()): number {
  const start = toUtcNoon(settings.start_date);
  if (!start) return 0;
  let end = settings.end_date;
  const today = toUtcNoon(todayISO);
  if (today && (!end || today < toUtcNoon(end)!)) end = todayISO;
  if ((settings.mode_periode ?? "harian") === "mingguan") {
    return countWeeksISO(settings.start_date, end);
  }
  return countWorkingDaysISO(settings.start_date, end);
}

export function getPeriodUnitLabel(settings: KaskelasSettings): "hari" | "minggu" {
  return (settings.mode_periode ?? "harian") === "mingguan" ? "minggu" : "hari";
}

export function calculateCoverageISO(params: {
  studentId: string;
  tanggalBayar: string;
  hariCover: number;
  payments: KasPayment[];
  settings: KaskelasSettings;
}): { coverDari: string; coverSampai: string } {
  const own = params.payments
    .filter((p) => p.student_id === params.studentId && p.cover_sampai)
    .sort((a, b) => String(b.cover_sampai).localeCompare(String(a.cover_sampai)));
  const lastCover = own[0]?.cover_sampai || "";
  let startDate: string;
  if (lastCover) {
    startDate = nextWorkingDayISO(lastCover);
  } else {
    const bayarAligned = alignToWorkingDayISO(params.tanggalBayar);
    const startSetting = alignToWorkingDayISO(params.settings.start_date || params.tanggalBayar);
    startDate = bayarAligned < startSetting ? startSetting : bayarAligned;
  }
  const range = expandWorkingDaysISO(startDate, params.hariCover);
  return { coverDari: range.from, coverSampai: range.to };
}

export function formatShortDate(value?: string | null): string {
  if (!value) return "-";
  const d = toUtcNoon(value);
  if (!d) return value;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
}

export function getStudentStatusInfo(
  item: Pick<RecapItem, "paidDays" | "outstandingDays" | "outstandingAmount" | "coverSampai" | "progress">,
  settings: KaskelasSettings,
  expectedWorkingDays: number,
  todayISO = todayWibISO(),
  formatRupiahFn: (n: number) => string = (n) => `Rp ${n.toLocaleString("id-ID")}`
): Pick<RecapItem, "status" | "badgeText" | "badgeTone" | "dateLabel" | "dateValue" | "detailDescription"> {
  const today = alignToWorkingDayISO(todayISO);
  const coverDate = item.coverSampai ? toUtcNoon(item.coverSampai) : null;
  const startAligned = alignToWorkingDayISO(settings.start_date || todayISO);
  const unit = getPeriodUnitLabel(settings);
  const mingguanMode = (settings.mode_periode ?? "harian") === "mingguan";
  const periodConfigured = !!String(settings.start_date || "").trim() && expectedWorkingDays > 0;

  if (!periodConfigured) {
    return {
      status: "periode_belum_diatur",
      badgeText: "Periode belum diatur",
      badgeTone: "slate",
      dateLabel: "Tanggal mulai kas",
      dateValue: settings.start_date ? formatShortDate(settings.start_date) : "Belum diatur",
      detailDescription: "Atur tanggal mulai kas di Pengaturan agar status lunas/tunggakan dihitung.",
    };
  }

  if (!coverDate) {
    return {
      status: "belum_bayar",
      badgeText: "Belum Bayar",
      badgeTone: "rose",
      dateLabel: "Mulai menunggak",
      dateValue: formatShortDate(startAligned),
      detailDescription: `Belum ada pembayaran tercatat. Total tunggakan ${formatRupiahFn(item.outstandingAmount)}.`,
    };
  }

  if (item.outstandingDays > 0) {
    return {
      status: "menunggak",
      badgeText: "Menunggak",
      badgeTone: "rose",
      dateLabel: "Menunggak sejak",
      dateValue: formatShortDate(nextWorkingDayISO(item.coverSampai!)),
      detailDescription: `${item.outstandingDays} ${unit} tertunggak (${formatRupiahFn(item.outstandingAmount)}).`,
    };
  }

  const aheadDays = mingguanMode
    ? Math.max(countWeeksISO(today, item.coverSampai!) - 1, 0)
    : Math.max(workingDaysBetweenISO(today, item.coverSampai!) - 1, 0);
  return {
    status: aheadDays > 0 ? "bayar_di_muka" : "up_to_date",
    badgeText: aheadDays > 0 ? "Bayar di muka" : "Up to date",
    badgeTone: "emerald",
    dateLabel: "Lunas sampai",
    dateValue: formatShortDate(item.coverSampai),
    detailDescription: aheadDays > 0 ? `Sudah menutup ${aheadDays} ${unit} ke depan.` : "Selaras dengan jadwal kas.",
  };
}

export function buildRecapData(params: {
  students: KaskelasStudent[];
  payments: KasPayment[];
  settings: KaskelasSettings;
  todayISO?: string;
  formatRupiah?: (n: number) => string;
}): RecapItem[] {
  const todayISO = params.todayISO ?? todayWibISO();
  const expectedDays = getExpectedWorkingDays(params.settings, todayISO);
  const kasPerHari = Math.max(1, params.settings.kas_per_hari || 1000);
  const fmt = params.formatRupiah ?? ((n: number) => `Rp ${n.toLocaleString("id-ID")}`);
  const mingguan = (params.settings.mode_periode ?? "harian") === "mingguan";

  return params.students
    .map((student) => {
      const own = params.payments.filter((p) => p.student_id === student.id);
      const totalBayar = own.reduce((sum, p) => sum + (p.jumlah || 0), 0);
      const paidDays = mingguan
        ? Math.floor(totalBayar / kasPerHari)
        : own.reduce(
            (sum, p) => sum + (p.cover_dari && p.cover_sampai ? workingDaysBetweenISO(p.cover_dari, p.cover_sampai) : p.hari_cover || 0),
            0
          );
      const outstandingDays = Math.max(expectedDays - paidDays, 0);
      const outstandingAmount = outstandingDays * kasPerHari;
      const coverSampai = own
        .filter((p) => p.cover_sampai)
        .sort((a, b) => String(b.cover_sampai).localeCompare(String(a.cover_sampai)))[0]?.cover_sampai || null;
      const progress = expectedDays > 0 ? Math.min((paidDays / expectedDays) * 100, 100) : 0;
      const statusInfo = getStudentStatusInfo(
        { paidDays, outstandingDays, outstandingAmount, coverSampai, progress },
        params.settings,
        expectedDays,
        todayISO,
        fmt
      );
      return {
        studentId: student.id,
        nama: student.nama,
        nis: student.nis,
        aktif: student.aktif,
        totalBayar,
        paidDays,
        outstandingDays,
        outstandingAmount,
        coverSampai,
        progress,
        ...statusInfo,
      };
    })
    .sort((a, b) => b.outstandingAmount - a.outstandingAmount);
}

function coveredDateSet(payments: KasPayment[], studentId: string): Set<string> {
  const set = new Set<string>();
  for (const p of payments) {
    if (p.student_id !== studentId || !p.cover_dari || !p.cover_sampai) continue;
    for (const iso of listWorkingDaysISO(p.cover_dari, p.cover_sampai, 400)) set.add(iso);
  }
  return set;
}

export function buildDailyStatusMatrix(params: {
  students: KaskelasStudent[];
  payments: KasPayment[];
  settings: KaskelasSettings;
  todayISO?: string;
  maxDays?: number;
}): { dates: string[]; rows: StatusMatrixRow[] } {
  const todayISO = params.todayISO ?? todayWibISO();
  const end = params.settings.end_date && params.settings.end_date < todayISO ? params.settings.end_date : todayISO;
  const dates = listWorkingDaysISO(params.settings.start_date, end, params.maxDays ?? 60);
  const rows = params.students.map((student) => {
    const covered = coveredDateSet(params.payments, student.id);
    return {
      studentId: student.id,
      nama: student.nama,
      nis: student.nis,
      cells: dates.map((date): StatusCell => ({ date, status: covered.has(date) ? "lunas" : "belum" })),
      paidDays: dates.filter((d) => covered.has(d)).length,
      outstandingDays: dates.filter((d) => !covered.has(d)).length,
      outstandingAmount: 0,
      coverSampai: null,
    };
  });
  return { dates, rows };
}

export function buildWeeklyStatusMatrix(params: {
  students: KaskelasStudent[];
  payments: KasPayment[];
  settings: KaskelasSettings;
  todayISO?: string;
  maxWeeks?: number;
}): { weeks: string[]; rows: StatusMatrixRow[] } {
  const todayISO = params.todayISO ?? todayWibISO();
  const end = params.settings.end_date && params.settings.end_date < todayISO ? params.settings.end_date : todayISO;
  const working = listWorkingDaysISO(params.settings.start_date, end, 300);
  const weekMap = new Map<string, string[]>();
  for (const iso of working) {
    const d = toUtcNoon(iso)!;
    const day = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() - day + 1);
    const monday = fromUtcNoon(d);
    weekMap.set(monday, [...(weekMap.get(monday) ?? []), iso]);
  }
  const weeks = [...weekMap.keys()].sort().slice(-(params.maxWeeks ?? 8));
  const rows = params.students.map((student) => {
    const covered = coveredDateSet(params.payments, student.id);
    const cells: StatusCell[] = weeks.map((week) => {
      const days = weekMap.get(week) ?? [];
      const paid = days.filter((d) => covered.has(d)).length;
      return { date: week, status: days.length > 0 && paid === days.length ? "lunas" : "belum" };
    });
    return {
      studentId: student.id,
      nama: student.nama,
      nis: student.nis,
      cells,
      paidDays: working.filter((d) => covered.has(d)).length,
      outstandingDays: working.filter((d) => !covered.has(d)).length,
      outstandingAmount: 0,
      coverSampai: null,
    };
  });
  return { weeks, rows };
}

export function buildKasTrendData(
  payments: KasPayment[],
  withdrawals: KaskelasWithdrawal[] = [],
  limit = 7
): KasTrendPoint[] {
  const byDate = new Map<string, { masuk: number; keluar: number }>();
  for (const p of payments) {
    const key = String(p.tanggal_bayar || "").slice(0, 10);
    if (!key) continue;
    const cur = byDate.get(key) ?? { masuk: 0, keluar: 0 };
    cur.masuk += p.jumlah || 0;
    byDate.set(key, cur);
  }
  for (const w of withdrawals) {
    const key = String(w.tanggal || "").slice(0, 10);
    if (!key) continue;
    const cur = byDate.get(key) ?? { masuk: 0, keluar: 0 };
    cur.keluar += w.jumlah || 0;
    byDate.set(key, cur);
  }
  if (!byDate.size) return [];
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-limit)
    .map(([tanggal, v]) => ({
      label: formatShortDate(tanggal).replace(/ \d{4}$/, ""),
      tanggal,
      masuk: v.masuk,
      keluar: v.keluar,
    }));
}

export type KaskelasSnapshot = {
  settings: KaskelasSettings;
  students: KaskelasStudent[];
  payments: KasPayment[];
  withdrawals: KaskelasWithdrawal[];
  dompet: number;
  saldoKas: number;
  totalSiswa: number;
  activeStudents: number;
  workingDays: number;
  expectedKas: number;
  progressPercent: number;
  recap: RecapItem[];
  topDebtors: RecapItem[];
  latestPayments: KasPayment[];
  trend: KasTrendPoint[];
  statusMatrix: { weeks: string[]; rows: StatusMatrixRow[] };
  dailyMatrix: { dates: string[]; rows: StatusMatrixRow[] };
};

export function validateKaskelasSettings(input: Partial<KaskelasSettings>): string | null {
  const kasPerHari = Number(input.kas_per_hari);
  if (!Number.isFinite(kasPerHari) || kasPerHari < 500) return "Kas per hari minimal Rp 500";
  if (!input.start_date || !toUtcNoon(input.start_date)) return "Tanggal mulai tidak valid";
  if (!input.end_date || !toUtcNoon(input.end_date)) return "Tanggal akhir tidak valid";
  if (input.end_date < input.start_date) return "Tanggal akhir tidak boleh sebelum tanggal mulai";
  if (!String(input.tahun_ajar || "").trim()) return "Label tahun ajar wajib diisi";
  return null;
}
