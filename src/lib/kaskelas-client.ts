import type { ApiResult } from "@/lib/api-types";
import { apiFetch } from "@/lib/api-http";
import { swrInvalidate, swrIsFresh, swrPeek, swrSet } from "@/lib/ttl-cache";
import type {
  KasPayment,
  KaskelasSettings,
  KaskelasSnapshot,
  KaskelasStudent,
  KaskelasWithdrawal,
} from "@/lib/kaskelas-logic";

const SWR_TTL_MS = 20_000;
const inflight = new Map<string, Promise<ApiResult<KaskelasSnapshot>>>();

function invalidateKaskelas() {
  swrInvalidate("GET /api/kaskelas");
  swrInvalidate("GET /api/dashboard");
  swrInvalidate("GET /api/admin/transactions");
  swrInvalidate("GET /api/summary");
  swrInvalidate("GET /api/members");
}

export function apiGetKaskelas(): Promise<ApiResult<KaskelasSnapshot>> {
  const key = "GET /api/kaskelas";
  const fresh = swrIsFresh(key, SWR_TTL_MS);
  const stale = swrPeek<KaskelasSnapshot>(key);
  if (fresh && stale !== null) return Promise.resolve({ ok: true, data: stale });

  const doFetch = async (): Promise<ApiResult<KaskelasSnapshot>> => {
    try {
      const res = await apiFetch<KaskelasSnapshot>("/api/kaskelas");
      if (res.ok) swrSet(key, res.data);
      return res;
    } finally {
      inflight.delete(key);
    }
  };

  if (stale !== null) {
    if (!inflight.has(key)) inflight.set(key, doFetch());
    return Promise.resolve({ ok: true, data: stale });
  }
  if (!inflight.has(key)) inflight.set(key, doFetch());
  return inflight.get(key)!;
}

export async function apiKaskelasCreateStudent(p: { nama: string; nis: string; aktif: boolean }): Promise<ApiResult<KaskelasStudent>> {
  const res = await apiFetch<KaskelasStudent>("/api/kaskelas/students", { method: "POST", body: p });
  if (res.ok) invalidateKaskelas();
  return res;
}

export async function apiKaskelasUpdateStudent(
  id: string,
  patch: { nama?: string; nis?: string; aktif?: boolean }
): Promise<ApiResult<KaskelasStudent>> {
  const res = await apiFetch<KaskelasStudent>(`/api/kaskelas/students/${encodeURIComponent(id)}`, { method: "PATCH", body: patch });
  if (res.ok) invalidateKaskelas();
  return res;
}

export async function apiKaskelasDeleteStudent(id: string): Promise<ApiResult<{ id: string }>> {
  const res = await apiFetch<{ id: string }>(`/api/kaskelas/students/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (res.ok) invalidateKaskelas();
  return res;
}

export async function apiKaskelasRecordKas(p: { student_id: string; jumlah: number; tanggal_bayar?: string; hari_cover?: number }): Promise<ApiResult<KasPayment>> {
  const res = await apiFetch<KasPayment>("/api/kaskelas/kas", { method: "POST", body: p });
  if (res.ok) invalidateKaskelas();
  return res;
}

export async function apiKaskelasCreateWithdrawal(p: {
  tanggal: string;
  jumlah: number;
  alasan: string;
  dibuat_oleh: string;
}): Promise<ApiResult<KaskelasWithdrawal>> {
  const res = await apiFetch<KaskelasWithdrawal>("/api/kaskelas/withdrawals", { method: "POST", body: p });
  if (res.ok) invalidateKaskelas();
  return res;
}

export async function apiKaskelasUpdateSettings(p: KaskelasSettings): Promise<ApiResult<KaskelasSettings>> {
  const res = await apiFetch<KaskelasSettings>("/api/kaskelas/settings", { method: "POST", body: p });
  if (res.ok) { swrInvalidate("GET /api/admin/settings"); invalidateKaskelas(); }
  return res;
}

export async function apiKaskelasExportBackup(): Promise<ApiResult<Record<string, unknown>>> {
  return apiFetch<Record<string, unknown>>("/api/kaskelas/backup");
}

export async function apiKaskelasImportBackup(payload: Record<string, unknown>): Promise<ApiResult<{ imported: boolean }>> {
  const res = await apiFetch<{ imported: boolean }>("/api/kaskelas/import", { method: "POST", body: payload });
  if (res.ok) invalidateKaskelas();
  return res;
}

export async function apiKaskelasReset(): Promise<ApiResult<{ reset: boolean }>> {
  const res = await apiFetch<{ reset: boolean }>("/api/kaskelas/reset", { method: "POST" });
  if (res.ok) invalidateKaskelas();
  return res;
}
