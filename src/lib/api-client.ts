import type {
  Bill,
  BillStatus,
  Member,
  PublicMember,
  Settings,
  Summary,
  Transaction,
} from "@/lib/app-types";
import type { ApiResult } from "@/lib/api-types";
import { apiFetch } from "@/lib/api-http";
import type { SheetSettings, SheetUserStatus } from "@/lib/sheets-contract";

export type MeResponse = {
  id: string;
  role: "member" | "admin";
  email: string;
  namaLengkap: string;
  nomorWa: string;
  member: Member | null;
};
export type LoginResponse = { role: "member" | "admin"; user: Member };
export type QrisResponse = {
  billId: string;
  periode: string;
  nominal: number;
  payload: string;
  dataUrl: string;
  svg: string;
};
export type ClaimResponse = { bill: Bill; kodeKonfirmasi: string; waLink: string };

export type DashboardResponse =
  | { summary: Summary; bills: Bill[]; settings: Settings }
  | { summary: Summary; recentTransactions: Transaction[]; pendingBillsCount: number };

export function apiGetMe(): Promise<ApiResult<MeResponse>> {
  return apiFetch<MeResponse>("/api/auth/me");
}

export function apiGetDashboard(): Promise<ApiResult<DashboardResponse>> {
  return apiFetch<DashboardResponse>("/api/dashboard");
}

export function apiLoginMember(email: string, password: string): Promise<ApiResult<LoginResponse>> {
  return apiFetch<LoginResponse>("/api/auth/login", { method: "POST", body: { email, password } });
}

export function apiRegisterMember(payload: {
  namaLengkap: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<ApiResult<Member>> {
  return apiFetch<Member>("/api/auth/register", { method: "POST", body: payload });
}

export function apiLogout(): Promise<ApiResult<{ loggedOut: boolean }>> {
  return apiFetch<{ loggedOut: boolean }>("/api/auth/logout", { method: "POST" });
}

export function apiGetSettings(): Promise<ApiResult<Settings>> {
  return apiFetch<Settings>("/api/settings");
}

export function apiGetSummary(): Promise<ApiResult<Summary>> {
  return apiFetch<Summary>("/api/summary");
}

export function apiGetBillsMe(): Promise<ApiResult<Bill[]>> {
  return apiFetch<Bill[]>("/api/bills/me");
}

export function apiGenerateQris(options?: { billId?: string; nominal?: number }): Promise<ApiResult<QrisResponse>> {
  const body: Record<string, unknown> = {};
  if (options?.billId) body.billId = options.billId;
  if (options?.nominal !== undefined) body.nominal = options.nominal;
  return apiFetch<QrisResponse>("/api/qris/generate", {
    method: "POST",
    body,
  });
}

export function apiClaimBill(billId: string): Promise<ApiResult<ClaimResponse>> {
  return apiFetch<ClaimResponse>(`/api/bills/${encodeURIComponent(billId)}/claim`, { method: "POST" });
}

export function apiGetMembersPublic(): Promise<ApiResult<{ weekCodes: string[]; members: PublicMember[] }>> {
  return apiFetch<{ weekCodes: string[]; members: PublicMember[] }>("/api/members/public");
}

export function apiAdminGetUsers(): Promise<ApiResult<Member[]>> {
  return apiFetch<Member[]>("/api/admin/users");
}

export function apiAdminSetUserStatus(id: string, status: SheetUserStatus): Promise<ApiResult<Member>> {
  return apiFetch<Member>(`/api/admin/users/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status },
  });
}

export function apiAdminSetUserNominal(
  id: string,
  nominalOverride: number | null
): Promise<ApiResult<Member>> {
  return apiFetch<Member>(`/api/admin/users/${encodeURIComponent(id)}/nominal`, {
    method: "PATCH",
    body: { nominalOverride },
  });
}

export function apiAdminGetBills(): Promise<ApiResult<Bill[]>> {
  return apiFetch<Bill[]>("/api/admin/bills");
}

export function apiAdminGenerateBills(tanggalISO: string, periode?: string): Promise<ApiResult<{ created: number; periode: string }>> {
  return apiFetch<{ created: number; periode: string }>("/api/admin/bills/generate", {
    method: "POST",
    body: { tanggalISO, ...(periode ? { periode } : {}) },
  });
}

export function apiAdminVerifyBill(
  billId: string,
  action: "approve" | "reject"
): Promise<ApiResult<Bill>> {
  return apiFetch<Bill>(`/api/admin/bills/${encodeURIComponent(billId)}/verify`, {
    method: "POST",
    body: { action },
  });
}

export function apiAdminGetTransactions(params?: {
  tipe?: "masuk" | "keluar" | "semua";
  q?: string;
}): Promise<ApiResult<Transaction[]>> {
  const sp = new URLSearchParams({
    tipe: params?.tipe ?? "semua",
    q: params?.q ?? "",
  });
  return apiFetch<Transaction[]>(`/api/admin/transactions?${sp.toString()}`);
}

export function apiAdminCreateTransaction(payload: {
  tipe: "masuk" | "keluar";
  nominal: number;
  tanggalISO: string;
  kategori: string;
  keterangan: string;
}): Promise<ApiResult<Transaction>> {
  return apiFetch<Transaction>("/api/admin/transactions", { method: "POST", body: payload });
}

export function apiAdminDeleteTransaction(id: string): Promise<ApiResult<{ id: string }>> {
  return apiFetch<{ id: string }>(`/api/admin/transactions/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function apiAdminGetSettings(): Promise<ApiResult<SheetSettings>> {
  return apiFetch<SheetSettings>("/api/admin/settings");
}

export function apiAdminUpdateSettings(
  patch: Partial<SheetSettings>
): Promise<ApiResult<SheetSettings>> {
  return apiFetch<SheetSettings>("/api/admin/settings", { method: "PATCH", body: patch });
}

export function apiAdminGetAudit(): Promise<ApiResult<Array<Record<string, string>>>> {
  return apiFetch<Array<Record<string, string>>>("/api/admin/audit");
}

export function activeBillOf(bills: Bill[]): Bill | null {
  return bills[0] ?? null;
}

export function statusOf(bills: Bill[], fallback: BillStatus = "belum_bayar"): BillStatus {
  return activeBillOf(bills)?.status ?? fallback;
}
