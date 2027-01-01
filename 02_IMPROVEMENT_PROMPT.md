# Prompt Perbaikan Lengkap — SIM Kas Kelas (CIPHER)

> Cara pakai: tempel prompt ini ke agen coding (Claude Code / Cursor / dll) bersama repo `sim-rksc`.
> Kerjakan **per fase**, jangan sekaligus — commit kecil, test tiap langkah (`npm run test && npm run lint && npm run build`).
> Jangan ubah palet warna CIPHER (`#0F1432`, `#FF0020`, `#FFAA01`, `#FFFFFF`) tanpa diminta eksplisit.

---

## KONTEKS UNTUK AGEN

Kamu mengerjakan **SIM Kas Kelas (CIPHER)**, aplikasi Next.js 16 (App Router) + TypeScript + Firestore (Firebase Admin SDK, server-only) untuk manajemen kas kelas dengan QRIS dinamis. Sudah live di produksi (`sim.cipherc.cc.cd`), jadi **semua perubahan harus backward-compatible dengan data Firestore yang sudah ada** — jangan hapus/ubah field tanpa migration path.

Baca dulu `PRD.md`, `ARCHITECTURE.md`, `DESIGN_SYSTEM.md` di root repo (akan ditambahkan) sebelum mulai. Ikuti `TASKS.md` sebagai urutan kerja resmi — update checklist di situ setiap fase selesai.

---

## FASE 1 — Keamanan Kritis (P0, kerjakan dulu, satu per satu)

### 1.1 Rate limiting login & register
- Tambahkan rate limiter berbasis IP + email pada `POST /api/auth/login` dan `POST /api/auth/register`.
- Gunakan pendekatan sederhana dulu: in-memory sliding window per-instance (mis. maks 5 percobaan gagal / 15 menit per kombinasi IP+email), dengan catatan jelas di komentar bahwa ini best-effort per-instance (Vercel multi-instance), dan sediakan env var opsional untuk Upstash Redis sebagai upgrade path nanti.
- Response saat limit tercapai: HTTP 429 dengan pesan Bahasa Indonesia yang konsisten dengan `CLIENT_ERROR_PATTERN` di `api-response.ts` (atau refactor sesuai 1.5 di bawah).
- Tambahkan test unit untuk limiter.

### 1.2 Perbaiki timing side-channel di login
- Di `src/app/api/auth/login/route.ts`: jika user tidak ditemukan, tetap jalankan `verifyPassword` terhadap salt+hash dummy (konstan, di-generate sekali) sebelum melempar error yang sama persis dengan kasus password salah. Tujuannya: waktu respons antara "email tidak ada" dan "password salah" tidak boleh berbeda signifikan.

### 1.3 Perbaiki open redirect di halaman login
- Di `src/app/login/page.tsx`: validasi nilai `next` dari query string — **hanya izinkan path yang dimulai dengan `/` dan TIDAK dimulai dengan `//` atau mengandung `://`**. Jika tidak valid, fallback ke `/dashboard`.
- Terapkan validasi yang sama di proxy (`src/proxy.ts`) saat generate `url.searchParams.set("next", path)` — pastikan `path` yang disisipkan juga sudah internal (ini otomatis aman karena berasal dari `request.nextUrl.pathname`, tapi tambahkan komentar penjelas kenapa sisi ini aman vs sisi client tidak).

### 1.4 Perbaiki konsistensi hapus transaksi vs status tagihan
- Di `src/lib/repository.ts` fungsi `transactions_remove`:
  - Sebelum hapus, cek apakah transaksi punya field `bill_id`.
  - Jika ada dan tagihan terkait masih berstatus `lunas`, **tolak penghapusan langsung** — wajibkan admin memakai aksi baru `transactions_void(id, reason, actor_id)` yang: (a) hapus/soft-delete transaksi, (b) kembalikan status bill terkait ke `belum_bayar` (atau `ditolak`, didiskusikan di PRD), (c) catat `reason` di audit log secara eksplisit (bukan string kosong).
  - Untuk transaksi manual (tanpa `bill_id`), hapus langsung tetap diizinkan seperti sekarang, tapi tambahkan field `detail` di audit log berisi ringkasan transaksi yang dihapus (tipe, nominal, kategori) — jangan biarkan kosong.
- Tambahkan test untuk kedua jalur ini di `src/lib/__tests__/`.

### 1.5 Tambahkan fitur reset password
- Desain alur: admin-assisted reset (cocok untuk skala kelas) — tambahkan endpoint `POST /api/admin/users/[id]/reset-password` (admin generate password sementara acak, force user ganti password saat login pertama — tambahkan field `must_change_password: boolean` di `SheetUser`).
- **Jangan** kirim password baru lewat channel tidak aman (email/WA) dalam bentuk plain text permanen di log/audit — tampilkan hanya sekali ke admin di response API, sama seperti pola `kodeKonfirmasi` yang sudah ada di `bills/claim`.
- Tambahkan halaman `/force-password-change` yang muncul wajib (via `proxy.ts`) jika `must_change_password === true`.

### 1.6 Security headers
- Di `next.config.ts`, tambahkan `headers()` config untuk semua route: `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` minimal, dan `Content-Security-Policy` yang mengizinkan sumber daya yang memang dipakai (self + font/CDN yang relevan — cek dulu apakah ada CDN eksternal dipakai, karena `frontend-design` policy proyek ini sepertinya self-contained).

---

## FASE 2 — Hardening Tambahan (P1)

### 2.1 Validasi `qris_static` saat disimpan
- Di `validatePatch()` (`src/app/api/admin/settings/route.ts`): saat `body.qris_static` diisi dan tidak kosong, panggil `verifyQrisCrc()` dari `src/lib/qris.ts` — tolak simpan jika CRC tidak valid, dengan pesan jelas ke admin.

### 2.2 Audit log lebih informatif
- Review semua pemanggilan `audit.add(...)` di `repository.ts` yang `detail`-nya generic/kosong (`transactions.remove`, dll) — isi dengan ringkasan data yang relevan (lihat 1.4).

### 2.3 Lockout setelah percobaan gagal berulang (opsional, lanjutan 1.1)
- Setelah N percobaan gagal berturut-turut untuk 1 akun (bukan hanya rate-limit global), tambahkan cooldown progresif (mis. 1 menit, lalu 5 menit, lalu 15 menit).

---

## FASE 3 — Refactor Arsitektur (P2, lakukan setelah P0/P1 stabil)

### 3.1 Evaluasi penghapusan layer `apps-script.ts`
- **Jangan hapus langsung.** Buat RFC singkat dulu (1 halaman) yang membandingkan: (a) pertahankan `callAppsScript` action-dispatch sebagai "stable contract layer", vs (b) panggil `repository` langsung dari setiap route API dan hapus `apps-script.ts` seluruhnya.
- Jika keputusan (b): refactor satu route per satu route, migrasi `toMember`/`toBill`/`toTransaction`/`toSettings`/`toSummary`/`toDashboard`/`buildWaLink` dipindah jadi fungsi mapper murni di file terpisah (`src/lib/mappers.ts`), dipanggil langsung dari route tanpa lewat `callAppsScript`.
- Pastikan setiap route tetap melalui `requireAuth()`/`requireAdmin()` yang sama — jangan sampai hilang saat refactor.

### 3.2 Sederhanakan mapper Firestore
- Di `repository.ts`, ubah `mapUserDoc`/`mapBillDoc`/dst agar ambil `const x = doc.data() as FirebaseFirestore.DocumentData` sekali di awal lalu akses field tanpa cast berulang per baris.

### 3.3 Helper angka terpusat
- Tambahkan `toNumberOrZero(v: unknown): number` di `src/lib/format.ts`, ganti semua idiom `Number(x) || 0` yang tersebar.

### 3.4 Perbaiki pendekatan deteksi client-error
- Ganti `CLIENT_ERROR_PATTERN` regex di `api-response.ts` dengan custom error class `ValidationError extends Error` (status 400) — semua `throw new Error("...")` yang sebelumnya mengandalikan regex diganti `throw new ValidationError("...")`. Ini lebih robust untuk pesan error baru/bahasa lain di masa depan.

### 3.5 Satukan pola cache TTL
- Ekstrak logika `server-cache.ts` dan `swr-cache.ts` jadi 1 generic `createTtlCache<T>()` di `src/lib/ttl-cache.ts`, dipakai keduanya dengan konfigurasi berbeda (server: module scope + single-flight; client: tanpa single-flight).

---

## FASE 4 — Frontend / UI-UX

### 4.1 Sentralisasi token warna
- Pindahkan semua hex hardcoded (`#0F1432`, `#FF0020`, `#FFAA01`, `#6B6B6B`, dll) dari className literal (`text-[#0F1432]`) ke CSS variable di `globals.css` (`--cipher-navy`, `--cipher-red`, `--cipher-yellow`, `--cipher-muted`) lalu referensikan via Tailwind `theme()`/utility class custom. Lihat `DESIGN_SYSTEM.md` untuk daftar lengkap token yang harus dibuat.
- Pastikan setiap token punya varian dark-mode di `@media (prefers-color-scheme: dark)` atau via `next-themes` class strategy yang sudah ada di `ThemeProviders.tsx`.

### 4.2 Pecah komponen besar
- `CashflowChart.tsx` (451 baris): pisahkan jadi `useCashflowData()` (hook fetching+formatting) + `CashflowChart` (render murni) + sub-komponen (`ChartLegend`, `ChartTooltip`, dst sesuai struktur internal saat ini).
- `MemberPaymentPanel.tsx` (298 baris): pisahkan logic klaim/generate QRIS ke custom hook `usePaymentFlow()`, sisakan komponen untuk render saja.

### 4.3 Konsistensi empty/loading state
- Audit semua halaman list (`/admin/anggota`, `/admin/transaksi`, `/riwayat`, `/admin/qris` history jika ada) — pastikan semua pakai `<EmptyState />` yang sama saat data kosong, dan tombol aksi (verifikasi, generate, hapus) selalu disable + tampilkan spinner saat `busy`.

### 4.4 Aksesibilitas
- Jalankan audit kontras warna (axe DevTools / Lighthouse) khusus untuk kombinasi `bg-[#FFAA01]` + teks, dan state disabled/placeholder. Perbaiki yang gagal WCAG AA (rasio kontras < 4.5:1 untuk teks normal).
- Pastikan semua form (login, register, admin forms) punya `aria-label`/`aria-describedby` yang sesuai untuk pesan error (`role="alert"` sudah dipakai di beberapa tempat — generalisasi).

### 4.5 Lengkapi dokumentasi visual
- Ganti placeholder SVG di `docs/screenshots/` dengan screenshot asli dari tiap halaman utama yang disebut README.

---

## FASE 5 — Observability & Operasional

### 5.1 Health check endpoint
- Tambahkan `GET /api/health` yang mengecek koneksi Firestore (1 read ringan) dan return `{ ok: true, firestore: "connected" }` atau 503 jika gagal — untuk monitoring uptime eksternal (UptimeRobot/BetterStack).

### 5.2 Scheduler eksplisit untuk generate tagihan
- Tambahkan Vercel Cron (`vercel.json` → `crons`) yang memanggil endpoint internal (terproteksi secret header) untuk menjalankan `ensureCurrentPeriodBills` setiap awal hari — jangan lagi 100% bergantung pada lazy-trigger dari request user, supaya tagihan baru pasti muncul tepat waktu walau tidak ada yang buka app di hari pertama periode.

---

## ATURAN KERJA UNTUK AGEN

1. Kerjakan fase berurutan (1 → 5). Dalam satu fase, kerjakan item satu per satu, commit per item dengan pesan jelas (`fix(security): rate limit login endpoint`).
2. Setiap item wajib disertai/diupdate test (`npm run test`), lint bersih (`npm run lint`), dan build sukses (`npm run build`) sebelum lanjut ke item berikutnya.
3. Jangan mengubah skema Firestore (nama field) yang sudah ada tanpa menulis catatan migrasi di `ARCHITECTURE.md` bagian "Perubahan Skema" dan tanpa memastikan kode lama tetap bisa baca data lama (lihat pola `nim`/`pin_hash` legacy yang sudah ada sebagai contoh non-destructive migration).
4. Update `TASKS.md`: centang item yang selesai, tambahkan catatan singkat jika ada keputusan desain yang berbeda dari rencana awal.
5. Jangan menyentuh palet warna CIPHER (`#0F1432`, `#FF0020`, `#FFAA01`, `#FFFFFF`) — hanya dipindah lokasinya (ke CSS variable), bukan diubah nilainya, kecuali diminta eksplisit oleh pemilik produk.
6. Semua pesan user-facing tetap dalam Bahasa Indonesia, konsisten dengan gaya yang sudah ada di kode (formal tapi santai, contoh: "Email atau password salah").
