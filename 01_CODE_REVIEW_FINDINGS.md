# Laporan Code Review — SIM Kas Kelas (CIPHER) `sim-rksc`

Reviewer peran: Software Engineer, UI/UX Designer, Frontend Developer, Backend Developer, Cybersecurity Engineer.
Target: repo `sim-rksc-main` (Next.js 16 App Router + TypeScript + Firestore Admin SDK), live di `https://sim.cipherc.cc.cd/*`.

Catatan umum: basis kode ini **jauh di atas rata-rata** proyek kas-kelas pada umumnya — ada test suite, pemisahan layer yang jelas, keamanan password & QRIS ditangani dengan serius. Temuan di bawah bersifat *hardening* dan *cleanup*, bukan "proyek ini berantakan".

---

## 1. Temuan Keamanan (Cybersecurity)

### 1.1 Kritis / Perlu Segera

| # | Temuan | File | Risiko |
|---|--------|------|--------|
| S1 | **Tidak ada rate limiting** di `/api/auth/login` dan `/api/auth/register`. | `src/app/api/auth/login/route.ts`, `register/route.ts` | Brute force password, enumerasi akun, spam registrasi. |
| S2 | **Timing side-channel di login**: jika email tidak ditemukan, request langsung reject tanpa menjalankan PBKDF2 dummy. Attacker bisa membedakan "email terdaftar" vs "tidak" dari response time. | `src/app/api/auth/login/route.ts` baris 12-15 | Akun enumeration. |
| S3 | **Open redirect pada parameter `?next=`** di halaman login — nilai `next` dari query string dipakai langsung di `router.replace(next)` tanpa validasi bahwa path tersebut relatif/internal. | `src/app/login/page.tsx` baris 17-21, 61 | Phishing: link `sim.cipherc.cc.cd/login?next=https://evil.site` terlihat sah tapi redirect ke luar setelah login. |
| S4 | **Konsistensi data saat hapus transaksi**: `transactions_remove` menghapus dokumen transaksi tanpa mengecek/melepas relasi ke `bill_id`. Jika admin menghapus transaksi "masuk" hasil `bills_verify(approve)`, tagihan terkait tetap berstatus `lunas` padahal uangnya sudah tidak tercatat di buku kas → saldo dan status tagihan jadi tidak sinkron. | `src/lib/repository.ts` `transactions_remove` (~L544) | Integritas data keuangan — bisa disalahgunakan untuk "menghilangkan" pemasukan tanpa membatalkan status lunas. |
| S5 | **Tidak ada audit-trail untuk siapa yang menghapus transaksi terkait tagihan**, dan tidak ada konfirmasi/alasan wajib saat hapus — `detail: ""` selalu kosong di audit `transactions.remove`. | `src/lib/repository.ts` L544-557 | Akuntabilitas lemah pada operasi finansial yang bersifat destruktif. |

### 1.2 Sedang

| # | Temuan | File | Catatan |
|---|--------|------|---------|
| S6 | Tidak ada mekanisme **lockout / CAPTCHA** setelah N percobaan login gagal. | auth | Terkait S1. |
| S7 | `SESSION_SECRET` tidak punya mekanisme rotasi / versioning (`kid`). Jika bocor, **semua** sesi (member & admin) langsung bisa dipalsukan selamanya sampai secret diganti manual + redeploy. | `src/lib/auth.ts` | Pertimbangkan `kid` di token agar bisa rotasi bertahap. |
| S8 | Cookie session **tidak di-revoke di server** saat logout — token HMAC stateless berarti token lama yang sudah di-copy (mis. dari device yang dicuri) tetap valid sampai `exp` walau user sudah "logout" di device lain. Tidak ada deny-list / session store. | `src/lib/auth.ts`, `logout/route.ts` | Acceptable untuk skala kecil, tapi perlu didokumentasikan sebagai limitasi yang disadari. |
| S9 | Validasi email register memakai regex longgar (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) — disclaimer sendiri "not perfect". Tidak ada verifikasi email (klik link) sama sekali, jadi akun bisa didaftarkan dengan email siapa saja (hanya dipakai untuk login, bukan reset password — jadi risikonya menengah). | `src/app/api/auth/register/route.ts` | — |
| S10 | **Tidak ada endpoint reset password / lupa password.** Jika member lupa password, satu-satunya jalan adalah admin reset manual (tidak terlihat ada endpoint untuk ini juga) → berarti saat ini **tidak ada cara reset password sama sekali** di kode yang di-review. | seluruh `api/auth/*` | Gap fungsional + keamanan (admin mungkin pegang password sementara via WhatsApp = buruk). |
| S11 | `wa_numbers_json` dan `qris_static` disimpan sebagai string bebas di Firestore tanpa skema/validasi ketat di level `PATCH /api/admin/settings` (hanya dicek "harus array" untuk wa_numbers_json, `qris_static` cuma `String()` — tidak divalidasi sebagai QRIS valid saat disimpan, baru divalidasi CRC saat generate). | `src/app/api/admin/settings/route.ts` | Admin bisa menyimpan QRIS rusak tanpa tahu sampai member coba bayar. |
| S12 | Tidak ditemukan **security headers** eksplisit (CSP, X-Frame-Options, Referrer-Policy, Permissions-Policy) di `next.config.ts` atau `proxy.ts`. | `next.config.ts` | Clickjacking & XSS defense-in-depth kurang. |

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
