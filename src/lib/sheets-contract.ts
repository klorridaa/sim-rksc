// Kontrak data bersama antara Route Handlers dan repository (Firestore).
// Semua field memakai snake_case sesuai dokumen Firestore.

export type SheetRole = "anggota" | "admin";
export type SheetUserStatus = "pending" | "aktif" | "ditolak";
export type SheetBillStatus = "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak";

export type SheetUser = {
  id: string;
  nim: string;
  nama: string;
  email: string;
  // Legacy PIN auth fields (non-destructive)
  pin_hash: string;
  // Password auth salt (PBKDF2) — reuse existing salt column
  salt: string;
  // New password auth field
  password_hash: string;
  role: SheetRole;
  status: SheetUserStatus;
  nomor_wa: string;
  nominal_override: number;
  created_at: string;
  must_change_password?: boolean;
};

export type SheetBill = {
  id: string;
  user_id: string;
  periode: string;
  nominal: number;
  status: SheetBillStatus;
  kode_konfirmasi: string;
  waktu_klaim: string;
  created_at: string;
};

export type SheetTransaction = {
  id: string;
  tipe: "masuk" | "keluar";
  kategori: string;
  nominal: number;
  tanggal_iso: string;
  keterangan: string;
  created_at: string;
  bill_id?: string;
  actor_id?: string;
  voided_at?: string;
  void_reason?: string;
  voided_by?: string;
};

export type SheetSettings = {
  periode_tagihan: "mingguan" | "bulanan";
  nominal_default: number;
  qris_static: string;
  wa_aktif: string;
  periode_aktif: string;
  wa_numbers_json: string;
};

export type SheetPublicSettings = Omit<SheetSettings, "qris_static">;

export type SheetAudit = {
  id: string;
  waktu_iso: string;
  actor_id: string;
  action: string;
  target: string;
  detail: string;
};

export type SheetSummary = {
  saldo: number;
  total_masuk: number;
  total_keluar: number;
  periode_aktif: string;
  pending_verifikasi: number;
  total_anggota: number;
};

export type DashboardData =
  | { summary: SheetSummary; bills: SheetBill[]; settingsPublic: SheetPublicSettings; recentTransactions: SheetTransaction[] }
  | { summary: SheetSummary; recentTransactions: SheetTransaction[]; pendingBillsCount: number };

export type AppsScriptAction =
  | "dashboard.get"
  | "users.create"
  | "users.getByNim"
  | "users.getByEmail"
  | "users.getById"
  | "users.list"
  | "users.setStatus"
  | "users.setNominal"
  | "users.resetPassword"
  | "users.setPassword"
  | "settings.getAdmin"
  | "settings.getPublic"
  | "settings.update"
  | "bills.getByUser"
  | "bills.getActive"
  | "bills.list"
  | "bills.create"
  | "bills.claim"
  | "bills.verify"
  | "bills.generate"
  | "transactions.list"
  | "transactions.create"
  | "transactions.remove"
  | "transactions.void"
  | "audit.list"
  | "summary.get";

export type AppsScriptRequest<A extends AppsScriptAction = AppsScriptAction> = {
  secret: string;
  action: A;
  payload: Record<string, unknown>;
};

export type AppsScriptResponse<T> = { ok: true; data: T } | { ok: false; error: string };
