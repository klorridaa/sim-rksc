// Server-only. Jangan pernah impor modul ini dari komponen "use client".
import type {
  AppsScriptAction,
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
import { repository } from "@/lib/repository";
import { toNumberOrZero } from "@/lib/format";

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
  "users.resetPassword": SheetUser;
  "users.setPassword": SheetUser;
  "settings.getAdmin": SheetSettings;
  "settings.getPublic": SheetPublicSettings;
  "settings.update": SheetSettings;
  "bills.getByUser": SheetBill[];
  "bills.getActive": SheetBill | null;
  "bills.list": SheetBill[];
  "bills.create": SheetBill;
  "bills.claim": SheetBill;
  "bills.verify": SheetBill;
  "bills.generate": { created: number; periode: string };
  "transactions.list": SheetTransaction[];
  "transactions.create": SheetTransaction;
  "transactions.remove": { id: string };
  "transactions.void": { id: string; bill_reverted: boolean };
  "audit.list": SheetAudit[];
  "summary.get": SheetSummary;
};

export async function callAppsScript<A extends AppsScriptAction>(
  action: A,
  payload: Record<string, unknown> = {}
): Promise<ActionResult[A]> {
  // Server-only facade: action dispatch → Firestore repository.
  // Kontrak action + payload tetap sama.
  try {
    switch (action) {
    case "dashboard.get": {
      const userId = typeof payload.userId === "string" ? payload.userId : undefined;
      return (await repository.dashboard_get(userId)) as ActionResult[A];
    }

    case "settings.getAdmin": {
      return (await repository.settings_getAdmin()) as ActionResult[A];
    }

    case "settings.getPublic": {
      return (await repository.settings_getPublic()) as ActionResult[A];
    }

    case "settings.update": {
      const patch = payload as Record<string, unknown>;
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      const rest = Object.fromEntries(Object.entries(patch).filter(([k]) => k !== "actor_id")) as Partial<SheetSettings>;
      return (await repository.settings_update(rest, actor_id)) as ActionResult[A];
    }

    case "users.getByNim": {
      const nim = typeof payload.nim === "string" ? payload.nim : "";
      return (await repository.users_getByNim(nim)) as ActionResult[A];
    }

    case "users.getByEmail": {
      const email = typeof payload.email === "string" ? payload.email : "";
      return (await repository.users_getByEmail(email)) as ActionResult[A];
    }

    case "users.getById": {
      const id = typeof payload.id === "string" ? payload.id : "";
      return (await repository.users_getById(id)) as ActionResult[A];
    }

    case "users.list": {
      return (await repository.users_list()) as ActionResult[A];
    }

    case "users.create": {
      const p = payload as {
        nama: string;
        email: string;
        password_hash: string;
        salt: string;
        role?: "admin" | "anggota";
        nim?: string;
      };
      return (await repository.users_create(p)) as ActionResult[A];
    }

    case "users.setStatus": {
      const id = typeof payload.id === "string" ? payload.id : "";
      const status = (payload as Record<string, unknown>).status as SheetUser["status"];
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      return (await repository.users_setStatus(id, status, actor_id)) as ActionResult[A];
    }

    case "users.setNominal": {
      const id = typeof payload.id === "string" ? payload.id : "";
      const nominal_override =
        typeof (payload as Record<string, unknown>).nominal_override === "number"
          ? ((payload as Record<string, unknown>).nominal_override as number)
          : null;
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      return (await repository.users_setNominal(id, nominal_override, actor_id)) as ActionResult[A];
    }

    case "users.resetPassword": {
      const id = typeof payload.id === "string" ? payload.id : "";
      const password_hash = typeof payload.password_hash === "string" ? payload.password_hash : "";
      const salt = typeof payload.salt === "string" ? payload.salt : "";
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      return (await repository.users_resetPassword(id, password_hash, salt, actor_id)) as ActionResult[A];
    }

    case "users.setPassword": {
      const id = typeof payload.id === "string" ? payload.id : "";
      const password_hash = typeof payload.password_hash === "string" ? payload.password_hash : "";
      const salt = typeof payload.salt === "string" ? payload.salt : "";
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      return (await repository.users_setPassword(id, password_hash, salt, actor_id)) as ActionResult[A];
    }

    case "bills.getByUser": {
      const userId = typeof payload.userId === "string" ? payload.userId : "";
      return (await repository.bills_getByUser(userId)) as ActionResult[A];
    }

    case "bills.getActive": {
      const userId = typeof payload.userId === "string" ? payload.userId : "";
      return (await repository.bills_getActive(userId)) as ActionResult[A];
    }

    case "bills.list": {
      return (await repository.bills_list()) as ActionResult[A];
    }

    case "bills.create": {
      const p = payload as { userId: string; periode: string; nominal?: number; actor_id?: string };
      return (await repository.bills_create(p)) as ActionResult[A];
    }

    case "bills.claim": {
      const billId = typeof payload.billId === "string" ? payload.billId : "";
      const kode_konfirmasi = typeof payload.kode_konfirmasi === "string" ? payload.kode_konfirmasi : "";
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      const waktu_klaim = typeof payload.waktu_klaim === "string" ? payload.waktu_klaim : new Date().toISOString();
      return (await repository.bills_claim(billId, kode_konfirmasi, actor_id, waktu_klaim)) as ActionResult[A];
    }

    case "bills.verify": {
      const billId = typeof payload.billId === "string" ? payload.billId : "";
      const action2 = (payload as Record<string, unknown>).action as "approve" | "reject";
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      return (await repository.bills_verify(billId, action2, actor_id)) as ActionResult[A];
    }

    case "bills.generate": {
      const p = payload as { periode: string; actor_id: string };
      return (await repository.bills_generate(p)) as ActionResult[A];
    }

    case "transactions.list": {
      const params = payload as { tipe?: string; q?: string };
      return (await repository.transactions_list(params)) as ActionResult[A];
    }

    case "transactions.create": {
      const p = payload as {
        tipe: "masuk" | "keluar";
        kategori: string;
        nominal: number;
        tanggal_iso: string;
        keterangan: string;
        actor_id: string;
      };
      return (await repository.transactions_create(p)) as ActionResult[A];
    }

    case "transactions.remove": {
      const id = typeof payload.id === "string" ? payload.id : "";
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      return (await repository.transactions_remove(id, actor_id)) as ActionResult[A];
    }

    case "transactions.void": {
      const id = typeof payload.id === "string" ? payload.id : "";
      const reason = typeof payload.reason === "string" ? payload.reason : "";
      const actor_id = typeof payload.actor_id === "string" ? payload.actor_id : "admin";
      return (await repository.transactions_void(id, reason, actor_id)) as ActionResult[A];
    }

    case "audit.list": {
      return (await repository.audit_list()) as ActionResult[A];
    }

    case "summary.get": {
      await repository.ensureCurrentPeriodBills("system");
      return (await repository.summary_get()) as ActionResult[A];
    }

      default: {
        // Type exhaustiveness fallback
        throw new Error(`Action tidak dikenal: ${action}`);
      }
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (msg.includes("FIREBASE_PROJECT_ID") && msg.includes("FIREBASE_PRIVATE_KEY")) {
      throw new ConfigError(msg);
    }
    throw e;
  }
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
    mustChangePassword: row.must_change_password === true,
  };
}

export function toBill(row: SheetBill): Bill {
  const periode = String(row.periode || "");
  return {
    id: String(row.id),
    memberId: String(row.user_id),
    periode: { label: periode },
    namaPeriode: `Periode ${periode}`,
    nominal: toNumberOrZero(row.nominal),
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
    nominal: toNumberOrZero(row.nominal),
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
      nominalDefault: toNumberOrZero(s.nominal_default),
    },
    waNumbers: wa ? [{ id: "wa-aktif", nomor: wa, label: "Admin Aktif", isActive: true }] : [],
    periodeAktif: String(s.periode_aktif || ""),
  };
}

export function toSummary(s: SheetSummary): Summary {
  return {
    saldo: toNumberOrZero(s.saldo),
    totalMasuk: toNumberOrZero(s.total_masuk),
    totalKeluar: toNumberOrZero(s.total_keluar),
    periodeAktif: String(s.periode_aktif || ""),
    pendingVerifikasi: toNumberOrZero(s.pending_verifikasi),
    totalAnggota: toNumberOrZero(s.total_anggota),
  };
}

export type DashboardResult =
  | { summary: Summary; bills: Bill[]; settings: Settings; recentTransactions: Transaction[] }
  | { summary: Summary; recentTransactions: Transaction[]; pendingBillsCount: number };

export function toDashboard(data: DashboardData): DashboardResult {
  if ("bills" in data) {
    return {
      summary: toSummary(data.summary),
      bills: data.bills.map(toBill).sort((a, b) => b.periode.label.localeCompare(a.periode.label)),
      settings: toSettings(data.settingsPublic),
      recentTransactions: (data.recentTransactions ?? []).map(toTransaction),
    };
  }
  return {
    summary: toSummary(data.summary),
    recentTransactions: data.recentTransactions.map(toTransaction),
    pendingBillsCount: toNumberOrZero(data.pendingBillsCount),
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
  resetUserPassword: (id: string, password_hash: string, salt: string, actorId: string) =>
    callAppsScript("users.resetPassword", { id, password_hash, salt, actor_id: actorId }),
  setUserPassword: (id: string, password_hash: string, salt: string, actorId: string) =>
    callAppsScript("users.setPassword", { id, password_hash, salt, actor_id: actorId }),

  getBillsByUser: (userId: string) => callAppsScript("bills.getByUser", { userId }),
  listBills: () => callAppsScript("bills.list"),
  claimBill: (billId: string, kodeKonfirmasi: string, actorId: string) =>
    callAppsScript("bills.claim", {
      billId,
      kode_konfirmasi: kodeKonfirmasi,
      waktu_klaim: new Date().toISOString(),
      actor_id: actorId,
    }),
  verifyBill: (billId: string, action: "approve" | "reject", actorId: string) =>
    callAppsScript("bills.verify", { billId, action, actor_id: actorId }),
  generateBills: (periode: string, actorId: string) =>
    callAppsScript("bills.generate", { periode, actor_id: actorId }),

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
  voidTransaction: (id: string, reason: string, actorId: string) =>
    callAppsScript("transactions.void", { id, reason, actor_id: actorId }),

  listAudit: () => callAppsScript("audit.list"),
  getSummary: () => callAppsScript("summary.get"),
};
