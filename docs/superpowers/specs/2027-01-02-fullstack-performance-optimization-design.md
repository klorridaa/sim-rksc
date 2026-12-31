# Full-Stack Performance, Navigation & Firestore Optimization — Design

## Intent

Navigasi antar halaman terasa instan, buffering/loading berulang hilang, round-trip
Firestore dipangkas, dan overhead render/bundle diperkecil. Semua perubahan menjaga
API contract (`/api/**` response shape) tetap sama.

## Goals

- Hilangkan waterfall `await` di repository.
- Kurangi full-collection scan & read/write berlebih (filter/select/limit).
- Cache in-process server (TTL pendek) untuk `getSettings()` dan fast-path
  `ensureCurrentPeriodBills()`.
- Client-side SWR cache per endpoint + invalidasi saat mutasi.
- `AuthGate` tidak re-fetch `/api/auth/me` tiap navigasi dan tidak memblokir render
  setelah login pertama.
- `AdminTopLayout` tidak melakukan full scan `bills`/`users` tiap mount.
- Navigasi internal pakai `<Link>`; `loading.tsx` di segmen utama.
- Region serverless Vercel diselaraskan dengan Firestore (`sin1`).
- Font stylesheet eksternal render-blocking → dibuat non-blocking (bukan dihapus).

## Non-goals

- Tidak mengubah arsitektur jadi murni Server Components / server actions.
- Tidak mengubah Firestore schema, index, atau rules.
- Tidak menambah dependency baru (cache ditulis manual, tanpa SWR/React Query).

## Constraints

- API contract & action dispatch (`callAppsScript`) tetap.
- Test yang ada (35) harus tetap lulus; tambah test untuk cache & fast-path.
- `npx tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build` wajib lulus.

## Approaches

- **A (dipilih) — Berlapis & aman**: server TTL cache + fast-path, slim queries,
  `Promise.all`, client SWR cache, AuthGate/notif cache, `<Link>`, `loading.tsx`,
  membuat fontshare non-blocking, `vercel.json` sin1. API contract tetap.
- B — Server Components + `unstable_cache`: hemat lebih besar, refactor luas, risiko
  regresi tinggi.
- C — Minimal (Promise.all + region + Link): tidak menyentuh loading berulang.

## Design

### 1. Server cache (`src/lib/server-cache.ts`)
- `cached(key, ttlMs, fn)` — in-process Map, menyimpan `{ value, expiresAt }` + dedupe
  in-flight promise (single-flight). `invalidate(key)` dan `invalidateAll()`.
- Dipakai `getSettings()` (TTL ~10s) — invalidasi saat `settings_update`.
- `ensureCurrentPeriodBills()` fast-path: simpan `lastEnsuredPeriode` per-proses;
  kalau `periode === lastEnsuredPeriode` dan masih dalam TTL, skip `bills_generate`
  (yang melakukan scan users+bills). Setelah `bills_generate` sukses set marker.
  Invalidasi marker saat `settings_update` / `users_create` / `users_setStatus` /
  `bills_generate` manual.

### 2. Slim queries (repository.ts)
- `dashboard_get(userId)`:
  - member: `Promise.all([settings_getPublic(), bills where user_id==, transactions])`
    — summary dihitung dari query slim (bills member + semua tx via select? ) →
    lihat detail di plan; minimal: settings + bills user + summary via `summary_get()`
    yang sudah `Promise.all`.
  - admin: `summary_get()` + `transactions orderBy tanggal_iso desc limit 50` +
    `bills where status == menunggu_verifikasi` (count, limit).
  - `Promise.all` antara settings & summary & query lain.
- `transactions_list`: `tipe` filter di query Firestore, `orderBy("tanggal_iso","desc")`,
  `limit(500)`; `q` tetap in-memory.
- `users_list` / `bills_list`: `limit` wajar (mis. 1000) + `select()` field minimal
  bila aman (users perlu field lengkap untuk mapper → tetap full doc, tapi limit).
- `bills_getByUser`: `where user_id ==` + `orderBy created_at desc` (index simple).

### 3. Client SWR cache (`src/lib/swr-cache.ts`)
- Map global `key -> { data, ts }`. `swrGet<T>(key, ttlMs)` / `swrSet` / `swrInvalidate(prefix)`.
- `apiFetch` untuk GET: kalau ada cache & belum kedaluwarsa → `onCache` callback?
  Lebih sederhana: expose `apiFetchCached` atau tambah opsi `cacheKey`.
- `apiGetMe`, `apiGetDashboard`, `apiAdminGetBills`, `apiAdminGetUsers`,
  `apiAdminGetSettings`, `apiAdminGetTransactions`, `apiGetMembersPublic`,
  `apiGetBillsMe` — pakai cache key = path+query; mutasi (`POST/PATCH/DELETE`)
  memanggil `swrInvalidate` untuk prefix terkait.
- Komponen: tampilkan cache seketika (state awal dari `swrPeek`), lalu revalidate
  di background.

### 4. AuthGate & layout
- `AuthGate`: cek cache `me` dulu (SWR). Kalau ada → langsung render children
  (tanpa skeleton) lalu revalidate di background. Hanya tampilkan skeleton kalau
  benar-benar belum ada data & belum pernah auth.
- `AdminTopLayout`: notifikasi dari cache (dari `apiAdminGetBills`/`apiAdminGetUsers`
  yang sudah di-cache) → tidak menambah request saat pindah halaman; invalidasi
  saat mutasi.

### 5. Navigation & render
- `/dashboard` tombol "Lihat Riwayat" → `<Link href="/riwayat">`.
- Tambah `loading.tsx` untuk `/dashboard`, `/riwayat`, `/anggota`, dan sub-segmen
  `/admin/*` (ringan, skeleton pendek) — `/admin/loading.tsx` sudah ada.
- `general-sans` **dipakai** (`--font-display`), jadi jangan hapus stylesheet
  `api.fontshare.com`. Jadikan non-blocking: `preconnect` + stylesheet
  `media="print" onLoad="this.media='all'"` (atau `next/font/local` bila ada file lokal).
- `dynamic()` chart sudah ada di `/admin`.

### 6. Runtime/config
- `vercel.json`: `{ "regions": ["sin1"] }` (Firestore asia-southeast2 → sin1 terdekat).
- Pastikan `next.config.ts` tidak memaksa no-cache; pertahankan `cacheComponents`,
  `partialPrefetching`.

## Yang diserahkan ke builder
- Nilai TTL pasti (usul: settings 10s, ensure 60s, SWR 30s).
- Detail `select()` yang aman vs mapper.
- Nama file helper & ekspor.
