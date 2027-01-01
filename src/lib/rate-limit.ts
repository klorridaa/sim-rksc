export class RateLimitError extends Error {
  readonly status = 429;

  constructor(message = "Terlalu banyak percobaan. Coba lagi nanti.") {
    super(message);
    this.name = "RateLimitError";
  }
}

type Bucket = { count: number; resetAt: number };
type RateLimitOpts = { limit?: number; windowMs?: number };

// Best-effort per-instance only (Vercel multi-instance tidak berbagi memori).
// Upgrade path: pakai Upstash Redis bila env RATE_LIMIT_UPSTASH_URL + RATE_LIMIT_UPSTASH_TOKEN diset.
const buckets = new Map<string, Bucket>();

const DEFAULT_LIMIT = 5;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

function optsOf(opts?: RateLimitOpts) {
  return { limit: opts?.limit ?? DEFAULT_LIMIT, windowMs: opts?.windowMs ?? DEFAULT_WINDOW_MS };
}

function read(key: string, windowMs: number, now: number): Bucket {
  const cur = buckets.get(key);
  if (!cur || cur.resetAt <= now) {
    const fresh = { count: 0, resetAt: now + windowMs };
    buckets.set(key, fresh);
    return fresh;
  }
  return cur;
}

export function assertRateLimit(key: string, opts?: RateLimitOpts): void {
  const { limit, windowMs } = optsOf(opts);
  const bucket = read(key, windowMs, Date.now());
  if (bucket.count >= limit) throw new RateLimitError();
}

export function hitRateLimit(key: string, opts?: RateLimitOpts): void {
  const { windowMs } = optsOf(opts);
  const bucket = read(key, windowMs, Date.now());
  bucket.count += 1;
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

export function rateLimitKey(ip: string, email: string): string {
  return `${ip}:${email.trim().toLowerCase()}`;
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const parts = fwd.split(",").map((p) => p.trim()).filter(Boolean);
    // Entri TERAKHIR ditambahkan oleh platform (Vercel edge) saat request
    // masuk — bukan entri pertama, yang bisa diisi bebas oleh client/attacker
    // sebelum mencapai edge, sehingga tidak bisa dipakai untuk bypass rate limit.
    if (parts.length) return parts[parts.length - 1];
  }
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim();
  return "unknown";
}
