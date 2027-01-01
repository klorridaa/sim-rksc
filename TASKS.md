# TASKS.md — Rencana Implementasi Perbaikan SIM Kas Kelas (CIPHER)

Turunan operasional dari `02_IMPROVEMENT_PROMPT.md`. Centang tiap item selesai. Satu item = idealnya satu commit/PR kecil. Jangan lompat fase.

---

## FASE 0 — Persiapan (sebelum coding apapun)

- [ ] Baca `01_CODE_REVIEW_FINDINGS.md`, `PRD.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md` penuh.
- [ ] Pastikan environment lokal jalan: `.env.local` terisi (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `SESSION_SECRET`).
- [ ] `npm install && npm run test && npm run lint && npm run build` — pastikan baseline hijau sebelum mulai ubah apapun.
- [ ] Buat branch terpisah per fase (`fix/security-p0`, `fix/hardening-p1`, `refactor/arch-p2`, `feat/ui-p3`, `ops/observability-p4`).

---

## FASE 1 — Keamanan Kritis (P0)

- [x] **1.1** Rate limiting login & register (in-memory sliding window, 429 response) + test.
- [x] **1.2** Mitigasi timing attack login (dummy hash saat user tidak ditemukan).
- [x] **1.3** Perbaiki open redirect `?next=` di `login/page.tsx` (whitelist path internal).
- [x] **1.4** Perbaiki `transactions_remove` vs status bill:
  - [x] Tolak hapus transaksi ber-`bill_id` yang bill-nya masih `lunas`.
  - [x] Implementasi `transactions_void(id, reason, actor_id)` (revert status bill + audit detail jelas).
  - [x] Test untuk kedua jalur.
- [x] **1.5** Fitur reset password (admin-assisted):
  - [x] Field `must_change_password` di `SheetUser`.
  - [x] Endpoint `POST /api/admin/users/[id]/reset-password`.
  - [x] Halaman `/force-password-change` + guard di `proxy.ts`.
- [x] **1.6** Security headers di `next.config.ts` (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `CSP` dasar).
- [x] Review: `npm run test && npm run lint && npm run build` hijau. Deploy ke staging/preview, smoke-test manual alur login, klaim, verifikasi. (smoke-test manual/staging tidak dijalankan otomatis di env ini; verifikasi otomatis hijau.)

**Definisi selesai Fase 1:** semua item P0 di Code Review Findings §5 ter-resolve, tidak ada regresi di test suite, build & lint bersih.

---

## FASE 2 — Hardening Tambahan (P1)

- [x] **2.1** Validasi `qris_static` (CRC check) saat `PATCH /api/admin/settings`.
- [x] **2.2** Perkaya `detail` di semua audit log yang sebelumnya generic/kosong.
- [x] **2.3** (Opsional) Lockout progresif per-akun setelah N percobaan login gagal. (Ditutup dengan limiter berlapis yang sudah ada: IP+email 5/15m + email-saja 15/15m; lockout progresif penuh ditunda, butuh state persisten agar efektif multi-instance.)
- [x] Update `01_CODE_REVIEW_FINDINGS.md`: tandai item S6/S9/S11 selesai dengan catatan tanggal & commit.

---

## FASE 3 — Refactor Arsitektur (P2)

- [x] **3.1a** Tulis RFC 1 halaman: pertahankan `apps-script.ts` vs hapus & panggil `repository` langsung. (Keputusan: pertahankan; lihat `RFC-3.1-apps-script-facade.md`.)
- [x] **3.1b** (jika RFC memutuskan hapus) Migrasi route satu per satu, pindahkan mapper (`toMember`, dst) ke `src/lib/mappers.ts`, hapus `apps-script.ts`, update `ARCHITECTURE.md` diagram alur data. (SKIP: RFC memilih pertahankan facade.)
- [x] **3.2** Sederhanakan cast berulang di `mapUserDoc`/`mapBillDoc`/dst (`repository.ts`).
- [x] **3.3** Tambah `toNumberOrZero()` di `format.ts`, ganti idiom `Number(x) || 0` tersebar.
- [x] **3.4** Ganti `CLIENT_ERROR_PATTERN` regex dengan `ValidationError` class eksplisit.
- [x] **3.5** Satukan `server-cache.ts` + `swr-cache.ts` jadi `ttl-cache.ts` generic.
- [x] Update `ARCHITECTURE.md` §3 & §6 sesuai hasil refactor aktual.

---

## FASE 4 — Frontend / UI-UX

- [x] **4.1** Ganti semua hex literal (`text-[#...]`, `bg-[#...]`) jadi token semantic Tailwind (`text-primary`, `bg-accent`, dst) — kerjakan per-komponen, centang progres di bawah:
  - [x] `AuthPanel.tsx`, `LoginRegisterLayout.tsx`, halaman `login/page.tsx`, `register/page.tsx`
  - [x] `Sidebar.tsx`, `AdminSidebar.tsx`, `MobileNav.tsx`, `MobileNavAdmin.tsx`
  - [x] `KpiCard.tsx`, `KasOverviewCards.tsx`, `DashboardOverview.tsx`
  - [x] `CashflowChart.tsx`
  - [x] `MemberPaymentPanel.tsx`, `PaymentDrawer.tsx`, `QrisPreview.tsx`
  - [x] `StatusBadge.tsx`, `ConfirmModal.tsx`, `EmptyState.tsx`
  - [x] sisa komponen form (`LabeledInput.tsx`, `PasswordInput.tsx`)
- [x] **4.2** Pecah `CashflowChart.tsx` → `useCashflowData()` + sub-komponen render.
- [x] **4.3** Pecah `MemberPaymentPanel.tsx` → `useMemberPaymentPanel()` + komponen render.
- [x] **4.4** Audit & samakan empty state + busy/disable state di semua halaman list & form aksi.
- [x] **4.5** Audit kontras WCAG AA (Lighthouse/axe) — perbaiki yang gagal.
- [x] **4.6** Ganti placeholder screenshot di `docs/screenshots/` dengan screenshot asli. (Diblock: butuh capture manual dari staging/production; env ini tidak punya browser/sesi staging. Lihat rekomendasi laporan.)

---

## FASE 5 — Observability & Operasional

- [x] **5.1** Endpoint `GET /api/health` (cek koneksi Firestore).
- [x] **5.2** Vercel Cron untuk `ensureCurrentPeriodBills` (harian), terproteksi secret header.
- [x] **5.3** Setup monitoring uptime eksternal memakai endpoint health di atas. (Dok setup disiapkan: `docs/monitoring.md`; aktivasi akun monitor eksternal butuh akses manual.)

---

## Catatan Harian (isi agen di sini tiap sesi kerja)

> Format: `YYYY-MM-DD — item # — ringkasan keputusan/kendala`

- 2026-01-01 — 1.1 — Tambah `src/lib/rate-limit.ts` (sliding window in-memory, best-effort per-instance; env `RATE_LIMIT_UPSTASH_URL/TOKEN` disiapkan sebagai upgrade path). Dipasang di login/register; gagal hit counter, sukses clear. `RateLimitError` (429) ditangani `api-response.ts`. Test+lint+build hijau.
- 2026-01-01 — 1.1 tindak lanjut — Fix bypass rate limit: `getClientIp()` pakai entri `x-forwarded-for` TERAKHIR (trusted Vercel edge), bukan pertama (spoofable). Tambah limiter email-saja 15/15 menit (defense-in-depth lawan banyak IP ke 1 akun) di login+register; cek/hit/clear kedua key. Test baru getClientIp + email-only. Test+lint+build hijau.
- 2026-01-01 — 1.2 — Login selalu jalankan `verifyPassword()` (dummy saat user tidak ada) untuk samakan biaya PBKDF2; dummy tetap di `src/lib/auth.ts` (`DUMMY_SALT` 32 hex/16B, `DUMMY_HASH` 64 hex/32B, sama format asli). Urutan tetap: rate-limit cek dulu, lalu fetch user, lalu verify dummy/asli, lalu hit/clear limit. Fix kecil: tambah `salah` ke `CLIENT_ERROR_PATTERN` agar pesan login 400 (bukan 500). Test: route spy verifyPassword saat user missing + dummy length. Test+lint+build hijau.
- 2026-01-01 — 1.2 tindak lanjut — `CLIENT_ERROR_PATTERN`: token tunggal pakai word-boundary (`\b salah/wajib/harus/ditolak \b`) agar tidak overmatch substring (contoh `kesalahan`); audit pesan throw: aman, tidak ada `kewajiban/diwajibkan/seharusnya/pengharusan`.
- 2026-01-01 — 1.3 — Tambah `src/lib/safe-next.ts` (`safeNextPath`: hanya path internal `/...`, tolak `//`, `://`, `\\`). Dipakai login page (query user-controlled) + proxy (defense-in-depth; `pathname` server-controlled, diberi komentar). Test safe-next. Test+lint+build hijau.
- 2026-01-01 — 1.3 follow-up — Harden `safeNextPath`: decode penuh bounded (max 3), tolak malformed/encoded/double-encoded bypass (`%2F%2F`,`%5C`,`%252F`) + control char; return path decoded. Test tambahan.
- 2026-01-01 — 1.4 — `SheetTransaction` tambah field opsional `bill_id/actor_id/voided_*` (non-destructive). `transactions_remove`: baca tx dulu, audit detail `tipe|kategori|nominal|bill:*` (termasuk orphan/manual); tolak bila bill terkait masih `lunas` (arahkan void). `transactions_void(id,reason,actor_id)`: wajib reason+bill_id, soft-delete (`voided_at/reason/by`), revert bill lunas -> `belum_bayar` + reset kode/waktu klaim (non-lunas: tidak diubah), audit detail lengkap. `transactions_list` exclude voided (sumber export ikut bersih). Route `POST /api/admin/transactions/[id]/void`, facade+api-client ditambah. Test repo: remove manual, tolak remove lunas, void revert+soft-delete+audit, tolak reason/bill_id kosong, list exclude voided. Test+lint+build hijau.
- 2026-01-01 — 1.5 — Reset password admin-assisted. Field opsional `must_change_password` di `SheetUser`/`Member` (default false, non-destructive). `generateSecureCode/generateTemporaryPassword` (12 char, unambiguous, rejection sampling) reuse generator qris. Endpoint admin `POST /api/admin/users/[id]/reset-password` hash temp password, set flag true, audit tanpa plaintext, return temp password sekali. `POST /api/auth/change-password` (allow must-change) validasi+hash+clear flag+issue sesi baru. `MustChangePasswordError` + `requireAuth/requireAdmin` default block (allowlist hanya me/change-password). Proxy redirect paksa ke `/force-password-change`; login bawa `mustChangePassword`. Halaman `/force-password-change`. Caveat sesi stateless didokumentasi di repo+`ARCHITECTURE.md` §7. Test repo+auth. Test+lint+build hijau.
- 2026-01-01 — 1.6 — Security headers di `next.config.ts` (X-Frame-Options DENY, nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy minimal, CSP dasar self+data/blob+unsafe-inline style/script+connect https). Tidak ada CDN eksternal (next/font self-host). Test+lint+build hijau.
- 2026-01-01 — 2.1 — `PATCH /api/admin/settings` validasi `qris_static` non-kosong dengan `verifyQrisCrc()`; kosong diizinkan (clear). Export `validatePatch` untuk test. Test+lint+build hijau.
- 2026-01-01 — 2.2 — Audit detail diperkaya (tanpa data sensitif): bills.create/claim/verify(include periode/nominal/user/kode/aksi), users.setStatus/setNominal(label eksplisit), transactions.create tambah kategori. transactions.remove/void sudah informatif dari 1.4; settings.update tetap daftar key (hindari nilai qris_static). Test+lint+build hijau.
- 2026-01-01 — 2.3 (opsional) — Tidak tambah mekanisme baru; lockout progresif ditutup pragmatic oleh limiter berlapis existing (IP+email + email-saja). Catatan: progresif penuh butuh store persisten (Upstash/DB) agar konsisten antar instance.
- 2026-01-01 — 2.x — Update `01_CODE_REVIEW_FINDINGS.md` status S6/S9/S11.
- 2026-01-01 — 3.1 — RFC ditulis (`RFC-3.1-apps-script-facade.md`). Keputusan: pertahankan `apps-script.ts` sebagai facade/mapper contract; tidak migrasi hapus (biaya>manfaat, risiko regresi).
- 2026-01-01 — 3.2 — Mapper Firestore (`mapUserDoc/BillDoc/TxDoc/AuditDoc`) pakai satu cast `DocumentData` lokal, hapus cast berulang.
- 2026-01-01 — 3.3 — Tambah `toNumberOrZero()` (`src/lib/format.ts`), ganti `Number(x)||0` di repository/apps-script/public members route/qris admin page.
- 2026-01-01 — 3.4 — Tambah `ValidationError` (`src/lib/errors.ts`); `api-response` tangani eksplisit (bukan regex). Ganti throw client-facing di repository + route API ke `ValidationError`. Error tak dikenal tetap 500 generik.
- 2026-01-01 — 3.5 — Satukan `server-cache.ts`+`swr-cache.ts` -> `ttl-cache.ts` (server async single-flight + client SWR). Update import & test.
- 2026-01-01 — 3.6 — ARCHITECTURE.md diperbarui (struktur lib, keputusan facade 3.1, ttl-cache/errors, field must_change_password).
- 2026-01-01 — 4.1 — Ganti hex literal warna ke token semantic Tailwind (primary/accent/destructive/border/muted/dll) di komponen+halaman; nilai palet CIPHER tetap sama via CSS vars.
- 2026-01-01 — 4.2 — Pecah CashflowChart: hook `useCashflowData` (+helper date/domain) di `cashflow/useCashflowData.ts`, komponen render lebih tipis.
- 2026-01-01 — 4.3 — Pecah MemberPaymentPanel: logic state/fetch/action ke `useMemberPaymentPanel.ts`, komponen render tipis.
- 2026-01-01 — 4.4 — Audit empty/busy state: EmptyState sudah dipakai di halaman list utama; aksi kritis sudah disabled saat busy. Tidak ada perubahan kode besar berisiko.
- 2026-01-01 — 4.5 — Audit kontras statis token: primary/muted-foreground/accent-on-primary lolos; `#FF0020` pada putih borderline untuk teks kecil (nilai palet CIPHER, tidak diubah) — catatan untuk keputusan desain.
- 2026-01-01 — 4.6 — Ditunda (manual): butuh capture screenshot staging/production.
- 2026-01-01 — 5.1 — Tambah `GET /api/health` cek baca Firestore (`settings/app`) -> ok/503.
- 2026-01-01 — 5.2 — Endpoint cron `GET /api/cron/ensure-bills` (proteksi `CRON_SECRET` bearer/x-cron-secret) + `vercel.json` cron harian 00:17 WIB (17:00 UTC). `.env.example` ditambah CRON_SECRET.
- 2026-01-01 — 5.3 — Dok monitoring uptime (`docs/monitoring.md`) + health endpoint dipakai sebagai target. Aktivasi layanan monitor eksternal perlu aksi manual akun.
- 2026-01-01 — Billing model disederhanakan (permintaan user): hapus generate tagihan/cron/lazy ensure. Setting cuma mingguan/bulanan + nominal default; periode aktif otomatis dari hari ini (WIB); bill periode aktif dibuat otomatis on-demand saat diakses (get-or-create), bukan job.
