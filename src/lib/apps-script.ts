// Server-only. Jangan pernah impor modul ini dari komponen "use client".
import type {
  AppsScriptAction,
  AppsScriptResponse,
  SheetAudit,
  SheetBill,
  DashboardData,
  SheetPublicSettings,
  SheetSettings,
  SheetSummary,
  SheetTransaction,
  SheetUser,
  SheetUserStatus,
} from "@/lib/sheets-contract";
import type { Bill, Member, Settings, Summary, Transaction } from "@/lib/app-types";

export class ConfigError extends Error {
  readonly status = 503;
  constructor(message: string) {
    super(message);
    this.name = "ConfigError";
  }
}

type ActionResult = {
  "dashboard.get": DashboardData;
  "users.create": SheetUser;
  "users.getByNim": SheetUser | null;
  "users.getByEmail": SheetUser | null;
  "users.getById": SheetUser | null;
  "users.list": SheetUser[];
  "users.setStatus": SheetUser;
  "users.setNominal": SheetUser;
  "settings.getAdmin": SheetSettings;
  "settings.getPublic": SheetPublicSettings;
  "settings.update": SheetSettings;
  "bills.getByUser": SheetBill[];
  "bills.getActive": SheetBill | null;
  "bills.list": SheetBill[];
  "bills.create": SheetBill;
  "bills.claim": SheetBill;
  "bills.verify": SheetBill;
  "transactions.list": SheetTransaction[];
  "transactions.create": SheetTransaction;
  "transactions.remove": { id: string };
  "audit.list": SheetAudit[];
  "summary.get": SheetSummary;
};

export async function callAppsScript<A extends AppsScriptAction>(
  action: A,
  payload: Record<string, unknown> = {}
): Promise<ActionResult[A]> {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!url || !secret) {
    throw new ConfigError("Integrasi belum dikonfigurasi: APPS_SCRIPT_URL dan APPS_SCRIPT_SECRET wajib diset");
  }

  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, action, payload }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Gagal menghubungi Google Apps Script");
  }

  if (!res.ok) throw new Error(`Google Apps Script merespons HTTP ${res.status}`);
  const json = (await res.json()) as AppsScriptResponse<ActionResult[A]>;
  if (!json.ok) throw new Error(json.error || "Google Apps Script menolak permintaan");
  return json.data;
}

export function toMember(row: SheetUser): Member {
  return {
    id: String(row.id),
    role: "member",
    email: String(row.email),
    namaLengkap: String(row.nama),
    statusAdmin: row.status === "aktif" ? "active" : row.status === "ditolak" ? "rejected" : "pending",
    nomorWa: row.nomor_wa ? String(row.nomor_wa) : undefined,
    nominalOverride: Number(row.nominal_override) > 0 ? Number(row.nominal_override) : undefined,
  };
}

export function toBill(row: SheetBill): Bill {
  const periode = String(row.periode || "");
  return {
    id: String(row.id),
    memberId: String(row.user_id),
    periode: { label: periode },
    namaPeriode: `Periode ${periode}`,
    nominal: Number(row.nominal) || 0,
    status: row.status,
    kodeKonfirmasi: row.kode_konfirmasi ? String(row.kode_konfirmasi) : undefined,
    waktuKlaimISO: row.waktu_klaim ? String(row.waktu_klaim) : undefined,
  };
}

export function toTransaction(row: SheetTransaction): Transaction {
  return {
    id: String(row.id),
    tipe: row.tipe,
    kategori: String(row.kategori || ""),
    nominal: Number(row.nominal) || 0,
    tanggalISO: String(row.tanggal_iso || ""),
    keterangan: String(row.keterangan || ""),
  };
}

export function toSettings(s: SheetSettings | SheetPublicSettings): Settings {
  const wa = String(s.wa_aktif || "").replace(/\D/g, "");
  return {
    period: {
      id: "periode",
      periodeTagihan: s.periode_tagihan === "mingguan" ? "mingguan" : "bulanan",
      nominalDefault: Number(s.nominal_default) || 0,
    },
    waNumbers: wa ? [{ id: "wa-aktif", nomor: wa, label: "Admin Aktif", isActive: true }] : [],
    periodeAktif: String(s.periode_aktif || ""),
  };
}

export function toSummary(s: SheetSummary): Summary {
  return {
    saldo: Number(s.saldo) || 0,
    totalMasuk: Number(s.total_masuk) || 0,
    totalKeluar: Number(s.total_keluar) || 0,
    periodeAktif: String(s.periode_aktif || ""),
    pendingVerifikasi: Number(s.pending_verifikasi) || 0,
    totalAnggota: Number(s.total_anggota) || 0,
  };
}

export type DashboardResult =
  | { summary: Summary; bills: Bill[]; settings: Settings }
  | { summary: Summary; recentTransactions: Transaction[]; pendingBillsCount: number };

export function toDashboard(data: DashboardData): DashboardResult {
  if ("bills" in data) {
    return {
      summary: toSummary(data.summary),
      bills: data.bills.map(toBill).sort((a, b) => b.periode.label.localeCompare(a.periode.label)),
      settings: toSettings(data.settingsPublic),
    };
  }
  return {
    summary: toSummary(data.summary),
    recentTransactions: data.recentTransactions.map(toTransaction),
    pendingBillsCount: Number(data.pendingBillsCount) || 0,
  };
}

export function buildWaLink(waNumber: string, text: string): string {
  const digits = String(waNumber || "").replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export const sheets = {
  getDashboard: (userId?: string) => callAppsScript("dashboard.get", userId ? { userId } : {}),
  getAdminSettings: () => callAppsScript("settings.getAdmin"),
  getPublicSettings: () => callAppsScript("settings.getPublic"),
  updateSettings: (patch: Partial<SheetSettings>, actorId: string) =>
    callAppsScript("settings.update", { ...patch, actor_id: actorId }),

  getUserByNim: (nim: string) => callAppsScript("users.getByNim", { nim }),
  getUserByEmail: (email: string) => callAppsScript("users.getByEmail", { email }),
  getUserById: (id: string) => callAppsScript("users.getById", { id }),
  listUsers: () => callAppsScript("users.list"),
  createUser: (p: {
    nim?: string;
    nama: string;
    email: string;
    password_hash: string;
    salt: string;
    role?: "anggota" | "admin";
  }) => callAppsScript("users.create", p),
  setUserStatus: (id: string, status: SheetUserStatus, actorId: string) =>
    callAppsScript("users.setStatus", { id, status, actor_id: actorId }),
  setUserNominal: (id: string, nominalOverride: number | null, actorId: string) =>
    callAppsScript("users.setNominal", { id, nominal_override: nominalOverride, actor_id: actorId }),

  getBillsByUser: (userId: string) => callAppsScript("bills.getByUser", { userId }),
  getActiveBill: (userId: string) => callAppsScript("bills.getActive", { userId }),
  listBills: () => callAppsScript("bills.list"),
  createBill: (p: { userId: string; periode: string; nominal?: number; actor_id?: string }) =>
    callAppsScript("bills.create", p),
  claimBill: (billId: string, kodeKonfirmasi: string, actorId: string) =>
    callAppsScript("bills.claim", {
      billId,
      kode_konfirmasi: kodeKonfirmasi,
      waktu_klaim: new Date().toISOString(),
      actor_id: actorId,
    }),
  verifyBill: (billId: string, action: "approve" | "reject", actorId: string) =>
    callAppsScript("bills.verify", { billId, action, actor_id: actorId }),

  listTransactions: (params: { tipe?: string; q?: string }) => callAppsScript("transactions.list", params),
  createTransaction: (p: {
    tipe: "masuk" | "keluar";
    kategori: string;
    nominal: number;
    tanggal_iso: string;
    keterangan: string;
    actor_id: string;
  }) => callAppsScript("transactions.create", p),
  removeTransaction: (id: string, actorId: string) =>
    callAppsScript("transactions.remove", { id, actor_id: actorId }),

  listAudit: () => callAppsScript("audit.list"),
  getSummary: () => callAppsScript("summary.get"),
};
