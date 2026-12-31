# Full-Stack Performance, Navigation & Firestore Optimization — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Navigasi instan, tanpa loading berulang, read Firestore dipangkas, overhead render/bundle kecil.

**Architecture:** Server in-process TTL cache + single-flight di `server-cache.ts`; slim Firestore queries (`where`/`orderBy`/`limit`) + `Promise.all` di `repository.ts`; client SWR cache di `swr-cache.ts` dipakai `api-client.ts`; `AuthGate`/`AdminTopLayout` konsumsi cache; `<Link>` + `loading.tsx`; `vercel.json` region `sin1`; font eksternal jadi non-blocking.

**Tech Stack:** Next.js 16 App Router, TypeScript, Firebase Admin SDK (Firestore), Vitest.

**Spec:** `docs/superpowers/specs/2027-01-02-fullstack-performance-optimization-design.md`

## Global Constraints

- API response shape `/api/**` tidak berubah.
- Tidak menambah dependency baru (cache ditulis manual).
- Wajib lulus: `npx tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build`.
- Test yang ada (35) harus tetap lulus.
- Nilai TTL: settings 10s, ensure 60s, SWR 30s.
- Cache key SWR = method+path+query; mutasi meng-invalidate prefix terkait.

## Review Focus

- Cache basi setelah mutasi: update settings/tagihan/transaksi harus langsung
  terlihat (invalidasi), bukan menunggu TTL habis.
- `AuthGate` di halaman admin saat user member: harus tetap redirect (role check),
  bukan render children dari cache.
- `ensureCurrentPeriodBills` saat periode berganti (minggu/bulan baru): marker
  di-reset dan bill periode baru benar-benar dibuat.
- `transactions_list` dengan `q`/`tipe` filter: hasil tetap benar setelah limit.
- Server cache antar request di serverless: cache in-process per-instance (aman,
  hanya cache, tidak boleh jadi sumber kebenaran — TTL pendek).

---

### Task 1: Server TTL cache helper + single-flight

**Files:**
- Create: `src/lib/server-cache.ts`
- Test: `src/lib/__tests__/server-cache.test.ts`

**Interfaces:**
- Produces:
  - `cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T>`
  - `invalidateKey(key: string): void`
  - `invalidatePrefix(prefix: string): void`
  - `clearServerCache(): void`

- [ ] **Step 1: Write failing test**

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { cached, invalidateKey, invalidatePrefix, clearServerCache } from "@/lib/server-cache";

describe("server-cache", () => {
  beforeEach(() => clearServerCache());

  it("memoize dalam TTL", async () => {
    let calls = 0;
    const fn = async () => { calls++; return 42; };
    expect(await cached("a", 1000, fn)).toBe(42);
    expect(await cached("a", 1000, fn)).toBe(42);
    expect(calls).toBe(1);
  });

  it("invalidateKey memaksa refetch", async () => {
    let calls = 0;
    const fn = async () => { calls++; return calls; };
    await cached("k", 1000, fn);
    invalidateKey("k");
    expect(await cached("k", 1000, fn)).toBe(2);
  });

  it("invalidatePrefix", async () => {
    let calls = 0;
    const fn = async () => { calls++; return calls; };
    await cached("settings:app", 1000, fn);
    invalidatePrefix("settings:");
    expect(await cached("settings:app", 1000, fn)).toBe(2);
  });
});
```

- [ ] **Step 2: Run test → FAIL ("cannot find module")**

Run: `npx vitest run src/lib/__tests__/server-cache.test.ts`

- [ ] **Step 3: Implement `src/lib/server-cache.ts`**

Map `key -> { value, expiresAt }` + Map `inflight` (single-flight: simpan promise,
hapus di finally). `cached`: kalau ada & `Date.now() < expiresAt` return value;
kalau inflight ada return itu; else set inflight = fn() (di-await), simpan value+expiry,
hapus inflight. `invalidateKey`/`invalidatePrefix`/`clearServerCache` hapus entry.
TTL `<=0` → jangan cache (langsung `fn()`).

- [ ] **Step 4: Run test → PASS**

- [ ] **Step 5: Commit**

```bash
git add src/lib/server-cache.ts src/lib/__tests__/server-cache.test.ts
git commit -m "perf: add server-side TTL cache helper with single-flight"
```

---

### Task 2: Cache `getSettings()` + fast-path `ensureCurrentPeriodBills()`

**Files:**
- Modify: `src/lib/repository.ts`
- Test: `src/lib/__tests__/firestore-repository.test.ts`

**Interfaces:**
- Consumes: `cached`, `invalidateKey`, `invalidatePrefix`, `clearServerCache` (Task 1).
- Produces: `ensureCurrentPeriodBills` sekarang skip `bills_generate` bila periode
  sudah di-ensure dalam TTL 60s; `settings_update` meng-invalidate cache settings.

- [ ] **Step 1: Tulis test di `firestore-repository.test.ts`**

`resetState()` dipanggil di `beforeEach`; tambahkan `clearServerCache()` (dari Task 1) di
`beforeEach` test file **dan** panggil `resetEnsureMarker()` (diekspor Task 2).

Test 1 (settings cache): state default sudah punya settings `app`. Panggil
`repository.settings_getPublic()` 2x. Assert `state.gets`/`state.sets` untuk settings
tidak bertambah pada panggilan ke-2 (tambahkan counter `state.gets: {col:string}[]`
di mock `makeQuery.get` jika belum ada; atau assert `state.sets` tidak berubah). Simplif
yang disarankan: tambah `state.gets` array (push `col`) di `makeQuery(col).get` dan
`makeDocRef.get`, lalu `expect(state.gets.filter(c=>c==="settings").length).toBe(1)`.
Test 2 (fast-path): set settings `mingguan`, 1 user `aktif`, bills kosong; panggil
`ensureCurrentPeriodBills("system")` → `created===1`; panggil lagi → `created===0`
**dan** jumlah `state.gets` untuk `users` tidak bertambah (tidak scan ulang).
Test 3 (invalidasi): setelah fast-path, panggil `resetEnsureMarker()` →
`ensureCurrentPeriodBills()` memanggil ulang `bills_generate` (created 0 tapi users di-scan lagi, atau assert `state.gets` users bertambah).

- [ ] **Step 2: Run → FAIL**

- [ ] **Step 3: Implement di `repository.ts`**
  - `getSettings()` bungkus `cached("settings:app", 10_000, () => …)`; di dalam cached
    fn lakukan baca/set default seperti sekarang.
  - `settings_update()`: setelah write+audit panggil `invalidateKey("settings:app")`.
  - `ensureCurrentPeriodBills()`:
    - `const settings = await getSettings(); const periode = getPeriodeKodeIni(...)`.
    - `const marker = await cached("ensure:" + periode, 60_000, async () => false)`?
      Ganti dengan pengecekan Map terpisah `lastEnsured = new Map<string, number>()`
      (periode → timestamp). Kalau `now - ts < 60_000` → return `{ created: 0, periode }`
      tanpa memanggil `bills_generate`. Setelah `bills_generate` sukses set marker.
    - Sync `periode_aktif` seperti sekarang (invalidasi settings cache setelah set).
  - `users_create`, `users_setStatus`, `bills_generate` (public) → invalidasi marker
    `lastEnsured` (hapus) supaya bill baru dibuat saat user baru aktif. Ekspor helper
    internal `resetEnsureMarker()` untuk test.
- [ ] **Step 4: Run → PASS (semua test repository lulus)**
- [ ] **Step 5: Commit**

```bash
git add src/lib/repository.ts src/lib/__tests__/firestore-repository.test.ts
git commit -m "perf: cache settings and fast-path ensureCurrentPeriodBills"
```

---

### Task 3: Slim Firestore queries + hilangkan waterfall di `dashboard_get`

**Files:**
- Modify: `src/lib/repository.ts`
- Test: `src/lib/__tests__/firestore-repository.test.ts`

**Interfaces:**
- Consumes: Task 2 (cached settings/ensure).
- Produces: `dashboard_get` performa (Promise.all, tanpa baca bills 2x);
  `transactions_list` query `where("tipe")`+`orderBy("tanggal_iso","desc")`+`limit(500)`.

- [ ] **Step 1: Tulis test**
  - `transactions_list({ tipe: "masuk" })` hanya memanggil query dengan `where tipe`
    (assert mock menerima where) + hasil terfilter benar.
  - `dashboard_get(userId)` tidak membaca seluruh koleksi bills dua kali: assert jumlah
    get ke `bills` sesuai (mis. 1x where user_id untuk member) — sesuaikan mock.
- [ ] **Step 2: Run → FAIL**
- [ ] **Step 3: Implement**
  - `transactions_list`: `let q = db.collection(COL.transactions); if tipe&&tipe!=="semua" q=q.where("tipe","==",tipe); snap = await q.orderBy("tanggal_iso","desc").limit(500).get();` lalu filter `q` in-memory.
  - `summary_get`: sudah Promise.all; tambahkan `select()` tak wajib (mapper butuh field).
    Pastikan `users`/`bills`/`transactions` tetap 1 get masing-masing.
  - `dashboard_get(userId)`:
    - `await this.ensureCurrentPeriodBills("system")` (fast-path Task 2).
    - member: `const [settingsPublic, billsSnap, summary] = await Promise.all([...])`
      dengan `summary` butuh semua bills → tetap `summary_get()`; hindari baca bills 2x:
      pakai `summary_get()` yang sudah ambil bills, lalu member bills = filter dari
      hasil `summary_get`? `summary_get` tak return list. Alternatif: hitung summary
      untuk member khusus dari bills member + semua tx. Simplif: member → `Promise.all([settings_getPublic(), bills where user_id==, transactions (untuk summary saldo)])` lalu computeSummary pakai bills member + users? Butuh users untuk total_anggota. → `Promise.all([settings_getPublic(), bills_user, txAll, usersSnap])` → computeSummary(users, bills_user? tidak, summary saldo butuh semua bills untuk pending_verifikasi — beda). **Keputusan:** member cukup butuh `summary` global (saldo, pending). Jadi tetap `summary_get()` + `bills where user_id==` + `settings_getPublic()` dalam satu `Promise.all` — ini menghilangkan baca bills dua kali (bukan lagi full bills).
    - admin: `Promise.all([summary_get(), transactions orderBy tanggal_iso desc limit 50, bills where status==menunggu_verifikasi (count/limit)])`.
  - `users_list` / `bills_list`: tambah `.limit(1000)`.
- [ ] **Step 4: Run → PASS**
- [ ] **Step 5: Commit**

```bash
git add src/lib/repository.ts src/lib/__tests__/firestore-repository.test.ts
git commit -m "perf: slim firestore queries and parallelize dashboard_get"
```

---

### Task 4: Client SWR cache (`swr-cache.ts`) + integrasi `api-client.ts`

**Files:**
- Create: `src/lib/swr-cache.ts`
- Modify: `src/lib/api-client.ts`
- Test: `src/lib/__tests__/swr-cache.test.ts`

**Interfaces:**
- Produces: `swrPeek<T>(key): T | null`, `swrSet<T>(key,val)`, `swrInvalidate(prefix)`,
  `clearSwrCache()`. `api-client` GET wrappers memakai cache key path (mis. `"GET /api/dashboard"`).
  Mutasi meng-invalidate prefix.

- [ ] **Step 1: Tulis test swr-cache (Map, peek/set/invalidate).**
- [ ] **Step 2: Run → FAIL**
- [ ] **Step 3: Implement `swr-cache.ts`**: Map `key -> { data, ts }`; `SWR_TTL=30_000`;
  `swrPeek` return data (apa pun umurnya — stale-while-revalidate), `swrSet` set data+ts,
  `swrInvalidate(prefix)` hapus key yang startsWith prefix.
- [ ] **Step 4: Integrasi di `api-client.ts`**: bungkus `apiGetMe`, `apiGetDashboard`,
  `apiGetBillsMe`, `apiGetMembersPublic`, `apiAdminGetBills`, `apiAdminGetUsers`,
  `apiAdminGetSettings`, `apiAdminGetTransactions`. Helper internal `cachedApiGet(key, fetcher)`
  yang: (a) ambil `swrPeek` — kalau ada & segar (<30s) langsung return `{ok:true,data}` tanpa fetch,
  (b) kalau ada tapi basi → kembalikan dulu? Di client wrapper, return stale lalu revalidate
  di background: implementasi: kalau ada stale, kick `fetcher().then(res=>res.ok&&swrSet(key,res.data))`
  (fire-and-forget) dan return stale `{ok:true,data}`. Kalau tidak ada → await fetch, swrSet.
  Mutasi (`apiAdminSetUserStatus`, `apiAdminSetUserNominal`, `apiAdminVerifyBill`,
  `apiAdminCreateTransaction`, `apiAdminDeleteTransaction`, `apiAdminUpdateSettings`,
  `apiClaimBill`, `apiLoginMember`, `apiLogout`) → `swrInvalidate("GET /api")` (atau prefix
  relevan) setelah sukses.
- [ ] **Step 5: Test lulus + `npx tsc --noEmit`; Commit**
  `git commit -m "perf: add client SWR cache and integrate api-client"`

---

### Task 5: AuthGate & AdminTopLayout pakai cache (tanpa re-fetch/blocking)

**Files:**
- Modify: `src/components/app/AuthGate.tsx`
- Modify: `src/components/app/AdminTopLayout.tsx`

**Interfaces:**
- Consumes: `swrPeek`, `swrInvalidate` (Task 4), `apiGetMe` (cached).

- [ ] **Step 1: `AuthGate`** — baca `swrPeek<MeResponse>("GET /api/auth/me")`:
  - Kalau ada & role cocok (atau role undefined) → `setReady(true)` langsung (tanpa skeleton),
    lalu revalidate di background via `apiGetMe()` (cached SWR). Kalau revalidate dapat role
    salah → redirect.
  - Kalau tidak ada cache → perilaku lama (fetch + skeleton).
- [ ] **Step 2: `AdminTopLayout`** — notifikasi: panggil `apiAdminGetBills()`/`apiAdminGetUsers()`
  (sekarang cached SWR → tanpa fetch ulang saat pindah halaman). Tidak ada perubahan logika.
  Pastikan tidak ada loop karena cache.
- [ ] **Step 3: `npx tsc --noEmit`, `npm run lint`, `npm run test` → lulus.**
- [ ] **Step 4: Commit**
  `git commit -m "perf: AuthGate and AdminTopLayout use SWR cache"`

---

### Task 6: Navigasi `<Link>` + `loading.tsx` segmen utama

**Files:**
- Modify: `src/app/dashboard/page.tsx` (`router.push("/riwayat")` → `<Link href="/riwayat">`)
- Create: `src/app/dashboard/loading.tsx`
- Create: `src/app/riwayat/loading.tsx`
- Create: `src/app/anggota/loading.tsx`
- Create: `src/app/admin/anggota/loading.tsx`, `admin/qris/loading.tsx`,
  `admin/tagihan/loading.tsx`, `admin/transaksi/loading.tsx`,
  `admin/verifikasi/loading.tsx`, `admin/whatsapp/loading.tsx`
  (ringan: skeleton baris pendek, `<div aria-busy>`).

- [ ] **Step 1:** ganti tombol dashboard jadi `<Link href="/riwayat" ...>` (style sama).
- [ ] **Step 2:** buat `loading.tsx` ringan (pakai komponen skeleton yang ada / div pendek).
- [ ] **Step 3: `npx tsc --noEmit` + `npm run lint` → lulus.**
- [ ] **Step 4: Commit** `git commit -m "perf: use next/link nav and add segment loading states"`

---

### Task 7: Hapus font eksternal + `vercel.json` region sin1

**Files:**
- Modify: `src/app/layout.tsx` (hapus `<head>` fontshare link, atau ganti `preconnect`)
- Create: `vercel.json`

- [ ] **Step 1:** `general-sans` **dipakai** (`--font-display` di globals.css) → jangan hapus
  stylesheet-nya. Ganti agar non-blocking: `<link rel="preconnect" href="https://api.fontshare.com" crossOrigin="anonymous" />` + stylesheet dengan
  `media="print" onLoad="this.media='all'"` (atau `rel="preload" as="style"`). Alternatif lebih
  baik bila ada file font lokal: ganti ke `next/font/local`. Default: preconnect + non-blocking
  stylesheet (tetap dapat General Sans, tidak render-blocking).
- [ ] **Step 2:** buat `vercel.json`:
  ```json
  { "regions": ["sin1"] }
  ```
- [ ] **Step 3: `npm run build` → lulus.**
- [ ] **Step 4: Commit** `git commit -m "perf: drop external font css and set vercel region sin1"`

---

### Task 8: Verifikasi penuh & push

- [ ] **Step 1:** `npx tsc --noEmit` → lulus.
- [ ] **Step 2:** `npm run lint` → lulus.
- [ ] **Step 3:** `npm run test` → lulus (semua).
- [ ] **Step 4:** `npm run build` → lulus.
- [ ] **Step 5:** `git status` bersih; commit terakhir sudah mencakup semua; push ke `main`.
  Pesan commit final gabungan bisa `perf: full-project performance, navigation, and firestore optimization`
  (squash/amend sesuai preferensi; atau biarkan per-task lalu 1 commit penutup).
- [ ] **Step 6:** tulis ringkasan bottleneck, perubahan, estimasi dampak, langkah manual Vercel.
