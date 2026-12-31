// Client-side SWR cache (stale-while-revalidate). Tanpa dependency baru.
// Sumber kebenaran tetap server; cache hanya untuk UX (tampil instan).

type Entry = { data: unknown; ts: number };

const store = new Map<string, Entry>();

export function swrPeek<T>(key: string): T | null {
  const e = store.get(key);
  return e ? (e.data as T) : null;
}

export function swrIsFresh(key: string, ttlMs: number): boolean {
  const e = store.get(key);
  if (!e) return false;
  return Date.now() - e.ts < ttlMs;
}

export function swrSet<T>(key: string, data: T): void {
  store.set(key, { data, ts: Date.now() });
}

export function swrInvalidate(prefix: string): void {
  for (const key of [...store.keys()]) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

export function clearSwrCache(): void {
  store.clear();
}
