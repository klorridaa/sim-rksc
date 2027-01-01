# Laporan Code Review — SIM Kas Kelas (CIPHER) `sim-rksc`

Reviewer peran: Software Engineer, UI/UX Designer, Frontend Developer, Backend Developer, Cybersecurity Engineer.
Target: repo `sim-rksc-main` (Next.js 16 App Router + TypeScript + Firestore Admin SDK), live di `https://sim.cipherc.cc.cd/*`.

Catatan umum: basis kode ini **jauh di atas rata-rata** proyek kas-kelas pada umumnya — ada test suite, pemisahan layer yang jelas, keamanan password & QRIS ditangani dengan serius. Temuan di bawah bersifat *hardening* dan *cleanup*, bukan "proyek ini berantakan".

---

## 1. Temuan Keamanan (Cybersecurity)

### 1.1 Kritis / Perlu Segera

| # | Temuan | File | Risiko |
|---|--------|------|--------|
| S1 | ✅ (2026-01-01, `03fa773`,`73b35ce`,`dc80474`) **Fixed.** Rate limit in-memory per IP+email (5/15m) + limiter email-saja (15/15m) pada login/register; IP diambil dari entri XFF terakhir (trusted edge). Login juga constant-time verify (dummy hash) untuk cegah enumerasi. | `src/lib/rate-limit.ts`, `login/route.ts`, `register/route.ts` | Sisa: best-effort per-instance; upgrade Upstash opsional. |
| S2 | ✅ (2026-01-01, `a981c6d`,`2de92aa`) **Fixed.** `safeNextPath()` whitelist path internal, decode bounded, tolak `//`, `://`, `\\`, encoded/double-encoded bypass, control char. Dipakai login page + proxy. | `src/lib/safe-next.ts`, `login/page.tsx`, `proxy.ts` | — |
| S3 | ⚠️ (2026-01-01) **Mitigated sebagian.** Ditambah defense-in-depth `mustChangePassword` guard di `requireAuth/requireAdmin` + proxy; security headers ditambah. Risiko secret bocor/rotasi (`kid`) tetap (arsitektural). | `auth.ts`, `proxy.ts`, `next.config.ts` | Perlu rotasi/kid secret terpisah. |
| S4 | ✅ (2026-01-01, `cf0ad70`) **Fixed.** `transactions_remove` tolak hapus tx dengan `bill_id` yang bill masih `lunas` (wajib void). Tambah `transactions_void` (soft-delete + audit detail + revert bill `lunas`->`belum_bayar`, reset kode/waktu klaim). `transactions_list` exclude voided (export ikut bersih). | `repository.ts`, `transactions/[id]/route.ts`, `transactions/[id]/void/route.ts` | — |
| S5 | ✅ (2026-01-01, `cf0ad70`,`898a841`) **Fixed.** `transactions.remove` isi detail ringkas (`tipe|kategori|nominal|bill:*`), `transactions.void` simpan alasan+status revert. Audit action lain diperkaya. | `repository.ts` | — |

### 1.2 Sedang

| # | Temuan | File | Catatan |
|---|--------|------|---------|
| S6 | ✅/⚠️ (2026-01-01, `03fa773`,`73b35ce`) **Mitigated.** Rate-limit + email-only limiter memberi lockout window efektif; CAPTCHA/progressive lockout persisten belum ada (butuh store shared). | `rate-limit.ts`, auth routes | Upgrade Upstash untuk progresif multi-instance. |
| S7 | `SESSION_SECRET` tidak punya mekanisme rotasi / versioning (`kid`). Jika bocor, **semua** sesi (member & admin) langsung bisa dipalsukan selamanya sampai secret diganti manual + redeploy. | `src/lib/auth.ts` | Pertimbangkan `kid` di token agar bisa rotasi bertahap. |
| S8 | Cookie session **tidak di-revoke di server** saat logout — token HMAC stateless berarti token lama yang sudah di-copy (mis. dari device yang dicuri) tetap valid sampai `exp` walau user sudah "logout" di device lain. Tidak ada deny-list / session store. | `src/lib/auth.ts`, `logout/route.ts` | Acceptable untuk skala kecil, tapi perlu didokumentasikan sebagai limitasi yang disadari. |
| S9 | ⚠️ (belum) **Open (product decision).** Regex tetap longgar by design; verifikasi email belum ada. Risiko diterima untuk skala kelas internal. | `register/route.ts` | Butuh email delivery/flow produk. |
| S10 | ✅ (2026-01-01, `668c348`) **Fixed.** Admin-assisted reset: endpoint reset (temp password unambiguous, tampil sekali), flag `must_change_password`, halaman paksa ganti password, guard proxy+API. | `auth.ts`, `repository.ts`, `force-password-change/*` | Caveat: sesi stateless lama tidak auto-revoke (lihat ARCHITECTURE §7). |
| S11 | ✅ (2026-01-01, `5272edb`) **Fixed.** `qris_static` divalidasi CRC saat PATCH settings (kosong tetap boleh untuk clear). | `admin/settings/route.ts` | `wa_numbers_json` masih validasi bentuk array saja (cukup untuk sekarang). |
| S12 | ✅ (2026-01-01, `1e02236`) **Fixed.** Security headers baseline ditambah via `next.config.ts` headers(). | `next.config.ts` | CSP dasar; review ulang jika tambah aset eksternal. |

### 1.3 Minor / Observasi Baik

- ✅ Password hashing: PBKDF2-SHA256, 210k iterasi, salt 16 byte, **timing-safe compare** — solid.
- ✅ Session cookie `HttpOnly`, `Secure` (production), `SameSite=Lax`, signed HMAC-SHA256, exp dicek di server — solid.
- ✅ `qris_static` konsisten difilter dari `settings_getPublic()` — tidak pernah bocor ke client. Validasi TLV + CRC16 sebelum convert — solid.
- ✅ Semua route admin konsisten memanggil `requireAdmin()`; route member konsisten memanggil `requireAuth()`; IDOR pada `bills/[id]/claim` sudah dicegah dengan mengecek bill milik `session.sub` sendiri — solid.
- ✅ `firestore.rules` menutup total akses client (`allow read, write: if false`) — benar, karena semua akses lewat Admin SDK di server.
- ✅ Error handling membedakan pesan client-safe vs internal (`CLIENT_ERROR_PATTERN`), tidak membocorkan stack trace Firestore — solid, meskipun pendekatan regex-matching pesan agak rapuh (lihat Code Quality C4).
- ✅ Tidak ditemukan `dangerouslySetInnerHTML`, `eval`, console.log sensitif, atau pola `: any` di luar test — kode cukup disiplin secara type-safety.

---

## 2. Temuan Arsitektur & Backend

| # | Temuan | Catatan |
|---|--------|---------|
| B1 | **Layer `apps-script.ts` (action-dispatch style `callAppsScript(action, payload)`) adalah sisa migrasi dari Google Apps Script.** Ini lapisan tidak perlu di arsitektur Next.js+Firestore murni — menambah indirection (route → `sheets.x()` → `callAppsScript("x.y", payload)` → `switch` case → `repository.x()`) tanpa manfaat nyata lagi karena tidak ada lagi Apps Script di seberang sana. | Menyulitkan tracing, menambah boilerplate type-casting (`payload as X`) yang justru mengurangi type-safety dibanding manggil `repository` langsung dari route. |
| B2 | **In-memory cache (`server-cache.ts`, `lastEnsuredPeriod` Map) tidak konsisten antar instance serverless.** Di Vercel, tiap cold start / instance punya memory sendiri — cache TTL 10 detik dan "fast-path ensure" 60 detik ini hanya optimasi per-instance, bukan global. Tidak salah, tapi perlu didokumentasikan sebagai best-effort optimization, bukan source of truth. | Jika scale > 1 instance concurrent, redundant `bills_generate` scan bisa tetap terjadi dari instance berbeda (sudah di-guard dengan "existing user_id" check jadi tidak duplikat data, hanya boros read). |
| B3 | **Tidak ada pagination sungguhan** di `users_list()`, `bills_list()`, `transactions_list()` — semua pakai `.limit(1000)` / `.limit(500)` lalu filter di memori (termasuk search `q` di `transactions_list`). Untuk kelas kecil ini aman, tapi tidak scalable dan boros read quota Firestore saat data bertambah. |
| B4 | `transactions_list` melakukan **filter teks di aplikasi (`.includes(q)`)**, bukan query Firestore — berarti **seluruh** collection transactions (maks 500) selalu di-fetch dulu baru difilter, walau user hanya cari 1 keyword. |
| B5 | Tidak ada **retry/backoff** eksplisit untuk panggilan Firestore (meski Admin SDK punya retry built-in untuk sebagian error, tidak ada circuit breaker untuk downtime Firestore yang lebih panjang). |
| B6 | `ConfigError` (503, env var belum lengkap) dideteksi dengan **mencocokkan substring pesan error** (`msg.includes("FIREBASE_PROJECT_ID")`) — rapuh terhadap perubahan copy pesan, lebih baik pakai custom Error class dari `firestore.ts` langsung. |
| B7 | Tidak ada **health-check endpoint** (`/api/health`) untuk memverifikasi koneksi Firestore saat deploy/monitoring. |
| B8 | Tidak ditemukan **cron/scheduler eksternal** untuk `ensureCurrentPeriodBills` — generate tagihan periode baru bergantung sepenuhnya pada ada-tidaknya request masuk (lazy trigger). Jika tidak ada satupun request (`dashboard.get`/`summary.get`) di awal periode, tagihan baru tidak otomatis muncul sampai ada yang buka app. Secara fungsional ini "self-healing" tapi berisiko delay notifikasi ke member. |

---

## 3. Temuan Frontend / UI-UX

| # | Temuan | Catatan |
|---|--------|---------|
| F1 | Styling **hardcoded hex color** (`#0F1432`, `#FFAA01`, `#FF0020`, `#6B6B6B`, dst) langsung di JSX (`className="text-[#0F1432]"`) tersebar di banyak komponen, bukan lewat CSS variable/Tailwind token terpusat. Konsekuensi: ganti satu warna brand = cari-ganti di puluhan file. | Sudah ada `globals.css` tapi tidak dipakai konsisten sebagai single source of truth warna. |
| F2 | `CashflowChart.tsx` (451 baris) dan `MemberPaymentPanel.tsx` (298 baris) termasuk **komponen gemuk** — campur fetching, state, formatting, dan render dalam satu file. Kandidat untuk dipecah (hooks custom + sub-komponen presentational). |
| F3 | Tidak terlihat ada **state kosong (empty state) yang konsisten** diuji di semua daftar (ada `EmptyState.tsx` generik — baik — tapi perlu diverifikasi dipakai di semua tabel: anggota, transaksi, audit, bukan hanya sebagian). |
| F4 | Tidak ada indikasi **skeleton/loading state granular** untuk setiap kartu KPI — ada `loading.tsx` per-route (baik, pakai Next.js App Router convention), tapi untuk interaksi client-side (klik "Verifikasi", "Generate Tagihan") perlu dipastikan tombol disable + spinner konsisten di semua aksi admin, bukan hanya form login/register. |
| F5 | **Aksesibilitas**: perlu audit kontras warna `#FFAA01` (kuning CIPHER) di atas background terang untuk teks — kuning di atas putih sering gagal WCAG AA. Perlu dicek tombol primer apakah teks di atasnya (`text-[#0F1432]` di atas `bg-[#FFAA01]`) cukup kontras — ini sebenarnya kombinasi yang baik (teks gelap di atas kuning), tapi border/placeholder/disabled states perlu dicek juga. |
| F6 | Redirect setelah login hardcode dua jalur (`/dashboard/admin` vs `next`) — baik secara logika, tapi rawan S3 (open redirect) di atas. |
| F7 | Tidak terlihat **dark mode toggle yang terhubung ke desain CIPHER** secara eksplisit walau ada `next-themes`/`ThemeProviders.tsx` — perlu dipastikan semua hex hardcoded (F1) juga punya varian dark mode, atau dark mode akan pecah warnanya (karena hex statis tidak otomatis berubah seperti CSS var `prefers-color-scheme`). |
| F8 | README menyebut folder `docs/screenshots/*.svg` sebagai **placeholder**, belum diganti screenshot asli — dokumentasi visual belum lengkap untuk onboarding kontributor baru. |

---

## 4. Code Quality / "Kode yang Tidak Perlu / Tidak Berguna"

| # | Temuan | File |
|---|--------|------|
| C1 | Layer `apps-script.ts` seluruhnya (349 baris) adalah **indirection yang bisa dihapus** jika proyek berkomitmen penuh ke Firestore (lihat B1). Memanggil `repository` langsung dari route API akan memangkas ~300 baris boilerplate dan type-casting `as X`. |
| C2 | Di `repository.ts`, fungsi `mapUserDoc`, `mapBillDoc`, `mapTxDoc`, dll melakukan **casting berulang** `(x as FirebaseFirestore.DocumentData).field` untuk tiap field — bisa disederhanakan dengan satu `const x = doc.data() as FirebaseFirestore.DocumentData;` di awal fungsi (sudah dilakukan untuk `x` tapi casting field tetap diulang tiap baris — redundan secara visual, tidak fungsional). |
| C3 | Baris kosong ganda (`\n\n`) tanpa alasan di beberapa tempat (`repository.ts` baris 26-27, 47-48) — kosmetik, rapikan dengan Prettier/ESLint `no-multiple-empty-lines`. |
| C4 | `CLIENT_ERROR_PATTERN` regex di `api-response.ts` yang mendeteksi "client error" dari **isi pesan Bahasa Indonesia** (`/tidak valid|wajib|tidak ditemukan|.../i`) adalah pendekatan rapuh — menambah satu validasi error baru dengan kata-kata di luar pola ini otomatis dianggap 500 Internal Server Error, bukan 400. Lebih baik pakai custom `ValidationError` class eksplisit seperti `AuthError`/`ConfigError`. |
| C5 | Dua sistem cache terpisah (`server-cache.ts` untuk server, `swr-cache.ts` untuk client) dengan API yang mirip tapi tidak dibagi (duplikasi pola TTL-map). Bisa diekstrak jadi 1 generic TTL-cache util yang dipakai dua-duanya (server pakai module-scope, client pakai yang sama tapi di browser). |
| C6 | Konversi `Number(x) || 0` dipakai puluhan kali tersebar di `repository.ts`, `apps-script.ts` — idiom berulang yang pantas jadi 1 helper `toNumberOrZero()` terpusat di `format.ts`/`utils.ts`. |
| C7 | Tipe `SheetUser` masih punya field legacy `nim` dan `pin_hash` yang menurut README adalah warisan migrasi — jika tidak dipakai fitur aktif manapun selain backward-compat, sebaiknya didokumentasikan jelas di `sheets-contract.ts` dengan komentar `@deprecated` + rencana pembersihan. |

---

## 5. Ringkasan Prioritas

**Harus sebelum lanjut pakai di produksi (P0):**
1. Tambahkan rate limiting di `/api/auth/login` & `/api/auth/register` (S1).
2. Perbaiki open redirect di halaman login (S3).
3. Perbaiki ketidaksinkronan `transactions_remove` vs status bill (S4) — minimal larang hapus transaksi yang `bill_id`-nya terkait tanpa membalikkan status bill, atau sediakan endpoint "void transaksi" yang benar.
4. Tambahkan fitur **reset password** (S10) — gap fungsional sekaligus keamanan.
5. Tambahkan security headers dasar (S12).

**Sebaiknya segera (P1):**
6. Mitigasi timing attack login (S2) — selalu jalankan hash dummy walau user tidak ditemukan.
7. Validasi `qris_static` saat disimpan admin, bukan hanya saat generate (S11).
8. Audit detail yang lebih informatif untuk aksi destruktif (S5).

**Boleh menyusul (P2 — refactor/cleanup):**
9. Evaluasi penghapusan layer `apps-script.ts` (B1/C1) demi kesederhanaan jangka panjang.
10. Pecah komponen besar (F2), sentralisasi token warna (F1), rapikan error-handling pattern (C4).
