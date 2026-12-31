// Weekly/monthly period helper.
// Supports legacy monthly format `YYYY/MM` (also accepts `YYYY-MM` input)
// and ISO weekly format `YYYY-Www` (example: `2026-W53`).

export type ParsedPeriode =
  | { kind: "weekly"; year: number; week: number; code: string }
  | { kind: "monthly"; year: number; month: number; code: string }
  | { kind: "unknown"; raw: string };

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export function normalizePeriodeCode(input: string | null | undefined): string {
  const s = String(input ?? "").trim();
  if (!s) return "";

  // Weekly: YYYY-Www
  // Accept 1-2 digit week in input, normalize to 2 digits.
  const mWeek = s.match(/^(\d{4})-W(\d{1,2})$/i);
  if (mWeek) {
    const year = Number(mWeek[1]);
    const week = Number(mWeek[2]);
    if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) return "";
    return `${year}-W${pad2(week)}`;
  }

  // Monthly legacy: YYYY/MM
  const mMonthSlash = s.match(/^(\d{4})\/(\d{2})$/);
  if (mMonthSlash) {
    const year = Number(mMonthSlash[1]);
    const month = Number(mMonthSlash[2]);
    if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return "";
    return `${year}/${pad2(month)}`;
  }

  // Monthly input: YYYY-MM
  const mMonthDash = s.match(/^(\d{4})-(\d{2})$/);
  if (mMonthDash) {
    const year = Number(mMonthDash[1]);
    const month = Number(mMonthDash[2]);
    if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return "";
    return `${year}/${pad2(month)}`;
  }

  return "";
}

export function parsePeriode(input: string | null | undefined): ParsedPeriode {
  const raw = String(input ?? "").trim();
  const normalized = normalizePeriodeCode(raw);
  if (!normalized) return { kind: "unknown", raw };

  const mWeek = normalized.match(/^(\d{4})-W(\d{2})$/);
  if (mWeek) {
    return {
      kind: "weekly",
      year: Number(mWeek[1]),
      week: Number(mWeek[2]),
      code: normalized,
    };
  }

  const mMonth = normalized.match(/^(\d{4})\/(\d{2})$/);
  if (mMonth) {
    return {
      kind: "monthly",
      year: Number(mMonth[1]),
      month: Number(mMonth[2]),
      code: normalized,
    };
  }

  return { kind: "unknown", raw };
}

// ISO week: Monday is day 1.
function isoDayFromUTC(date: Date): number {
  // 0 (Sun) -> 7, 1 (Mon) -> 1
  const d = date.getUTCDay();
  return ((d + 6) % 7) + 1;
}

export function isoWeekStartUTC(year: number, week: number): Date {
  // Jan 4 always lies in ISO week 1.
  const jan4 = new Date(Date.UTC(year, 0, 4, 0, 0, 0, 0));
  const isoDay = isoDayFromUTC(jan4); // 1..7
  // Monday of ISO week 1
  const mondayWeek1 = new Date(jan4);
  mondayWeek1.setUTCDate(jan4.getUTCDate() - (isoDay - 1));

  // Monday of requested week
  const target = new Date(mondayWeek1);
  target.setUTCDate(mondayWeek1.getUTCDate() + (week - 1) * 7);
  return target;
}

export function isoYearWeekFromUTC(dateUTC: Date): { year: number; week: number } {
  // Work in UTC.
  const d = new Date(dateUTC.getTime());

  const isoDay = isoDayFromUTC(d);
  // Thursday of current ISO week.
  d.setUTCDate(d.getUTCDate() - (isoDay - 4));

  const year = d.getUTCFullYear();

  const jan4 = new Date(Date.UTC(year, 0, 4, 0, 0, 0, 0));
  const jan4IsoDay = isoDayFromUTC(jan4);
  const week1Monday = new Date(jan4);
  week1Monday.setUTCDate(jan4.getUTCDate() - (jan4IsoDay - 1));

  const diffDays = Math.round((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0) - Date.UTC(week1Monday.getUTCFullYear(), week1Monday.getUTCMonth(), week1Monday.getUTCDate(), 0, 0, 0, 0)) / (24 * 60 * 60 * 1000));
  const week = Math.floor(diffDays / 7) + 1;
  return { year, week };
}

function addDaysUTC(dateUTC: Date, days: number): Date {
  const d = new Date(dateUTC.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function formatDayId(dateUTC: Date): string {
  // Stabilize month names in Indonesian.
  return dateUTC.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Jakarta",
  });
}

export function formatPeriodeShortLabel(code: string | null | undefined): string {
  const parsed = parsePeriode(code);
  if (parsed.kind === "weekly") return `M${parsed.week}`;
  if (parsed.kind === "monthly") return `${parsed.year}-${pad2(parsed.month)}`;
  return "-";
}

export function formatPeriodeLabel(code: string | null | undefined): string {
  const parsed = parsePeriode(code);
  if (parsed.kind === "weekly") {
    const start = isoWeekStartUTC(parsed.year, parsed.week);
    const end = addDaysUTC(start, 6);

    const startLabel = formatDayId(start);
    const endLabel = formatDayId(end);

    // If year changes, include year on end.
    const startYear = start.getUTCFullYear();
    const endYear = end.getUTCFullYear();

    // Example required: `M53 (28 Des – 3 Jan 2027)`
    const dash = " – ";
    return `${formatPeriodeShortLabel(parsed.code)} (${startLabel}${dash}${startYear !== endYear ? `${endLabel.split(" ").slice(0, 2).join(" ")} ${endYear}` : endLabel})`;
  }

  if (parsed.kind === "monthly") {
    const monthName = new Date(Date.UTC(parsed.year, parsed.month - 1, 1)).toLocaleDateString("id-ID", {
      month: "long",
      timeZone: "Asia/Jakarta",
    });
    // Example: `2026-12` -> `Desember 2026`.
    return `${monthName.charAt(0).toUpperCase()}${monthName.slice(1)} ${parsed.year}`;
  }

  return "-";
}

export function listMingguKodeTerakhir(refWeekCode: string | null | undefined, count = 6): string[] {
  const parsed = parsePeriode(refWeekCode);
  const now = new Date();

  let refStartUTC: Date;
  if (parsed.kind === "weekly") {
    refStartUTC = isoWeekStartUTC(parsed.year, parsed.week);
  } else {
    const { year, week } = isoYearWeekFromUTC(now);
    refStartUTC = isoWeekStartUTC(year, week);
  }

  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = addDaysUTC(refStartUTC, -i * 7);
    const yw = isoYearWeekFromUTC(d);
    out.push(`${yw.year}-W${pad2(yw.week)}`);
  }
  return out;
}

export function getMingguKodeIni(date = new Date()): string {
  // Hitung di WIB (Asia/Jakarta) supaya batas minggu konsisten dengan bulanan.
  const yw = isoYearWeekFromUTC(shiftToWibDate(date));
  return `${yw.year}-W${pad2(yw.week)}`;
}

// Geser Date ke "tanggal WIB" dalam bentuk UTC agar helper UTC-based bisa dipakai.
function shiftToWibDate(date: Date): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = Number(parts.find((p) => p.type === "year")?.value ?? "1970");
  const m = Number(parts.find((p) => p.type === "month")?.value ?? "01");
  const d = Number(parts.find((p) => p.type === "day")?.value ?? "01");
  return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
}

export function getMingguKodeOffsetWeeks(offsetWeeks: number, date = new Date()): string {
  const ms = date.getTime() + offsetWeeks * 7 * 24 * 60 * 60 * 1000;
  const d = new Date(ms);
  return getMingguKodeIni(d);
}

export function getBulanKodeIni(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "1970";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  return `${y}/${m}`;
}

export function getPeriodeKodeIni(periodeTagihan: "mingguan" | "bulanan", date = new Date()): string {
  return periodeTagihan === "bulanan" ? getBulanKodeIni(date) : getMingguKodeIni(date);
}
