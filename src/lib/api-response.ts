import { AuthError, MustChangePasswordError } from "@/lib/auth";
import { ConfigError } from "@/lib/apps-script";
import { RateLimitError } from "@/lib/rate-limit";

export const READ_CACHE_CONTROL = "private, max-age=15";

export function apiOk<T>(data: T, status = 200, cacheControl?: string) {
  return Response.json(
    { ok: true, data },
    { status, headers: cacheControl ? { "Cache-Control": cacheControl } : undefined }
  );
}

// \b pada token tunggal: cegah overmatch substring (mis. "kesalahan" mengandung "salah").
const CLIENT_ERROR_PATTERN = /tidak valid|\bwajib\b|tidak ditemukan|sudah terdaftar|tidak bisa|\bditolak\b|\bharus\b|terlalu banyak|\bsalah\b/i;

export function apiErr(error: unknown) {
  if (error instanceof AuthError) {
    return Response.json({ ok: false, error: error.message }, { status: error.status });
  }
  if (error instanceof MustChangePasswordError) {
    return Response.json({ ok: false, error: error.message, code: "MUST_CHANGE_PASSWORD" }, { status: error.status });
  }
  if (error instanceof RateLimitError) {
    return Response.json({ ok: false, error: error.message }, { status: error.status });
  }
  if (error instanceof ConfigError) {
    return Response.json({ ok: false, error: "Konfigurasi server belum lengkap" }, { status: 503 });
  }
  const message = error instanceof Error ? error.message : "";
  const isClientError = CLIENT_ERROR_PATTERN.test(message);
  if (!isClientError) {
    // Jangan bocorkan detail error internal (Firestore, stack, dsb) ke client.
    console.error("[api] unexpected error:", error);
    return Response.json({ ok: false, error: "Terjadi kesalahan server" }, { status: 500 });
  }
  return Response.json({ ok: false, error: message }, { status: 400 });
}

export async function runRoute<T>(fn: () => Promise<T>, status = 200, cacheControl?: string) {
  try {
    return apiOk(await fn(), status, cacheControl);
  } catch (error) {
    return apiErr(error);
  }
}

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

export function str(value: unknown): string {
  return String(value ?? "").trim();
}

export function num(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error("Nominal tidak valid");
  return n;
}
