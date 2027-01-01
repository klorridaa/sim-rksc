// TTL cache helpers (generic). Dua mode: server async (single-flight) & client SWR.
// Cache = akselerator UX, bukan sumber kebenaran. TTL pendek + invalidasi saat mutasi.

type Entry<T = unknown> = { value: T; expiresAt: number };

// ---------- Server (async + single-flight, per-instance) ----------
const serverStore = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  if (ttlMs <= 0) return fn();

  const hit = serverStore.get(key);
  if (hit && Date.now() < hit.expiresAt) return hit.value as T;

  const pending = inflight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = (async () => {
    try {
      const value = await fn();
      serverStore.set(key, { value, expiresAt: Date.now() + ttlMs });
      return value;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

export function invalidateKey(key: string): void {
  serverStore.delete(key);
  inflight.delete(key);
}

export function invalidatePrefix(prefix: string): void {
  for (const key of [...serverStore.keys()]) {
    if (key.startsWith(prefix)) serverStore.delete(key);
  }
  for (const key of [...inflight.keys()]) {
    if (key.startsWith(prefix)) inflight.delete(key);
  }
}

export function clearServerCache(): void {
  serverStore.clear();
  inflight.clear();
}

// ---------- Client SWR (sync, stale-while-revalidate) ----------
type SwrEntry = { data: unknown; ts: number };
const swrStore = new Map<string, SwrEntry>();

export function swrPeek<T>(key: string): T | null {
  const e = swrStore.get(key);
  return e ? (e.data as T) : null;
}

export function swrIsFresh(key: string, ttlMs: number): boolean {
  const e = swrStore.get(key);
  if (!e) return false;
  return Date.now() - e.ts < ttlMs;
}

export function swrSet<T>(key: string, data: T): void {
  swrStore.set(key, { data, ts: Date.now() });
}

export function swrInvalidate(prefix: string): void {
  for (const key of [...swrStore.keys()]) {
    if (key.startsWith(prefix)) swrStore.delete(key);
  }
}

export function clearSwrCache(): void {
  swrStore.clear();
}
