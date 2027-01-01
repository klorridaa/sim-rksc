import type {
  Bill,
  Member,
  PublicMember,
  Settings,
  Summary,
  Transaction,
} from "@/lib/app-types";
import type { ApiResult } from "@/lib/api-types";
import { apiFetch } from "@/lib/api-http";
import type { SheetSettings, SheetUserStatus } from "@/lib/sheets-contract";
import { swrInvalidate, swrIsFresh, swrPeek, swrSet } from "@/lib/ttl-cache";

const SWR_TTL_MS = 30_000;
const inflight = new Map<string, Promise<unknown>>();

function cachedGet<T>(key: string): Promise<ApiResult<T>> {
  const fresh = swrIsFresh(key, SWR_TTL_MS);
  const stale = swrPeek<T>(key);
  if (fresh && stale !== null) return Promise.resolve({ ok: true, data: stale } as ApiResult<T>);

  // Revalidate in background; return stale data now if ada.
  const doFetch = async (): Promise<ApiResult<T>> => {
    try {
      const res = await apiFetch<T>(key.replace(/^GET /, ""));
      if (res.ok) swrSet(key, res.data);
      return res;
    } finally {
      inflight.delete(key);
    }
  };

  if (stale !== null) {
    if (!inflight.has(key)) inflight.set(key, doFetch());
    return Promise.resolve({ ok: true, data: stale } as ApiResult<T>);
  }

  if (!inflight.has(key)) inflight.set(key, doFetch());
  return inflight.get(key) as Promise<ApiResult<T>>;
}

export function invalidateApiCache(): void {
  swrInvalidate("GET /api/");
}

export type MeResponse = {
  id: string;
  role: "member" | "admin";
  email: string;
  namaLengkap: string;
  nomorWa: string;
  member: Member | null;
};
export type LoginResponse = { role: "member" | "admin"; user: Member; mustChangePassword?: boolean };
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
  | { summary: Summary; bills: Bill[]; settings: Settings; recentTransactions: Transaction[] }
  | { summary: Summary; recentTransactions: Transaction[]; pendingBillsCount: number };

export function apiGetMe(): Promise<ApiResult<MeResponse>> {
  return cachedGet<MeResponse>("GET /api/auth/me");
}

export function apiGetDashboard(): Promise<ApiResult<DashboardResponse>> {
  return cachedGet<DashboardResponse>("GET /api/dashboard");
}

export async function apiLoginMember(email: string, password: string): Promise<ApiResult<LoginResponse>> {
  const res = await apiFetch<LoginResponse>("/api/auth/login", { method: "POST", body: { email, password } });
  if (res.ok) invalidateApiCache();
  return res;
}

export function apiRegisterMember(payload: {
  namaLengkap: string;
  email: string;
  password: string;
  confirmPassword: string;
}): Promise<ApiResult<Member>> {
  return apiFetch<Member>("/api/auth/register", { method: "POST", body: payload });
}

export async function apiLogout(): Promise<ApiResult<{ loggedOut: boolean }>> {
  const res = await apiFetch<{ loggedOut: boolean }>("/api/auth/logout", { method: "POST" });
  invalidateApiCache();
  return res;
}

export function apiGetBillsMe(): Promise<ApiResult<Bill[]>> {
  return cachedGet<Bill[]>("GET /api/bills/me");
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

export async function apiClaimBill(billId: string): Promise<ApiResult<ClaimResponse>> {
  const res = await apiFetch<ClaimResponse>(`/api/bills/${encodeURIComponent(billId)}/claim`, { method: "POST" });
  if (res.ok) { swrInvalidate("GET /api/bills"); swrInvalidate("GET /api/dashboard"); swrInvalidate("GET /api/members"); swrInvalidate("GET /api/admin"); }
  return res;
}

export function apiGetMembersPublic(): Promise<ApiResult<{ weekCodes: string[]; members: PublicMember[] }>> {
  return cachedGet<{ weekCodes: string[]; members: PublicMember[] }>("GET /api/members/public");
}

export function apiAdminGetUsers(): Promise<ApiResult<Member[]>> {
  return cachedGet<Member[]>("GET /api/admin/users");
}

export async function apiAdminSetUserStatus(id: string, status: SheetUserStatus): Promise<ApiResult<Member>> {
  const res = await apiFetch<Member>(`/api/admin/users/${encodeURIComponent(id)}/status`, { method: "PATCH", body: { status } });
  if (res.ok) { swrInvalidate("GET /api/admin/users"); swrInvalidate("GET /api/admin/bills"); swrInvalidate("GET /api/members"); swrInvalidate("GET /api/dashboard"); }
  return res;
}

export async function apiAdminSetUserNominal(id: string, nominalOverride: number | null): Promise<ApiResult<Member>> {
  const res = await apiFetch<Member>(`/api/admin/users/${encodeURIComponent(id)}/nominal`, { method: "PATCH", body: { nominalOverride } });
  if (res.ok) { swrInvalidate("GET /api/admin/users"); swrInvalidate("GET /api/members"); }
  return res;
}

export function apiAdminGetBills(): Promise<ApiResult<Bill[]>> {
  return cachedGet<Bill[]>("GET /api/admin/bills");
}

export async function apiAdminVerifyBill(billId: string, action: "approve" | "reject"): Promise<ApiResult<Bill>> {
  const res = await apiFetch<Bill>(`/api/admin/bills/${encodeURIComponent(billId)}/verify`, { method: "POST", body: { action } });
  if (res.ok) { swrInvalidate("GET /api/admin/bills"); swrInvalidate("GET /api/dashboard"); swrInvalidate("GET /api/bills"); swrInvalidate("GET /api/admin/transactions"); }
  return res;
}

export function apiAdminGetTransactions(params?: {
  tipe?: "masuk" | "keluar" | "semua";
  q?: string;
}): Promise<ApiResult<Transaction[]>> {
  const sp = new URLSearchParams({
    tipe: params?.tipe ?? "semua",
    q: params?.q ?? "",
  });
  return cachedGet<Transaction[]>(`GET /api/admin/transactions?${sp.toString()}`);
}

export async function apiAdminCreateTransaction(payload: {
  tipe: "masuk" | "keluar";
  nominal: number;
  tanggalISO: string;
  kategori: string;
  keterangan: string;
}): Promise<ApiResult<Transaction>> {
  const res = await apiFetch<Transaction>("/api/admin/transactions", { method: "POST", body: payload });
  if (res.ok) { swrInvalidate("GET /api/admin/transactions"); swrInvalidate("GET /api/dashboard"); }
  return res;
}

export async function apiAdminDeleteTransaction(id: string): Promise<ApiResult<{ id: string }>> {
  const res = await apiFetch<{ id: string }>(`/api/admin/transactions/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.ok) { swrInvalidate("GET /api/admin/transactions"); swrInvalidate("GET /api/dashboard"); }
  return res;
}

export async function apiAdminVoidTransaction(id: string, reason: string): Promise<ApiResult<{ id: string; bill_reverted: boolean }>> {
  const res = await apiFetch<{ id: string; bill_reverted: boolean }>(`/api/admin/transactions/${encodeURIComponent(id)}/void`, {
    method: "POST",
    body: { reason },
  });
  if (res.ok) { swrInvalidate("GET /api/admin/transactions"); swrInvalidate("GET /api/admin/bills"); swrInvalidate("GET /api/dashboard"); swrInvalidate("GET /api/bills"); }
  return res;
}

export function apiAdminGetSettings(): Promise<ApiResult<SheetSettings>> {
  return cachedGet<SheetSettings>("GET /api/admin/settings");
}

export async function apiAdminUpdateSettings(
  patch: Partial<SheetSettings>
): Promise<ApiResult<SheetSettings>> {
  const res = await apiFetch<SheetSettings>("/api/admin/settings", { method: "PATCH", body: patch });
  if (res.ok) { swrInvalidate("GET /api/admin/settings"); swrInvalidate("GET /api/dashboard"); swrInvalidate("GET /api/members"); swrInvalidate("GET /api/bills"); }
  return res;
}
