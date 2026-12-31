# Firestore Migration Design — SIM Kas Kelas (CIPHER)

## Intent
Ganti backend Google Sheets + Apps Script menjadi Cloud Firestore memakai `firebase-admin` di sisi server Next.js, tanpa ubah kontrak JSON yang dipakai UI.

## Goals
- Satu source of truth di Firestore.
- `src/lib/apps-script.ts` jadi facade server-only yang mempertahankan export `sheets` + mapper `toMember/toBill/toTransaction/toSettings/toSummary/toDashboard` dan tetap dipakai semua Route Handlers.
- Semua read/write Firestore pakai `firebase-admin` (server-side). Tidak ada client SDK.
- Auth tetap pakai logic di `src/lib/auth.ts` (PBKDF2 WebCrypto + session cookie `HttpOnly`).
- Setiap aksi bisnis yang sebelumnya dilakukan Apps Script diduplikasi di `src/lib/repository.ts`.
- Buat `firestore.rules` menolak read/write langsung dari client.
- Buat `scripts/seed-admin.mjs` one-shot untuk admin pertama.

## Non-Goals
- Tidak migrasi data lama dari Google Sheets (start bersih).
- Tidak memakai Firebase Authentication.

## Firestore Collection & Document Model
- `users`: field snake_case kompatibel kontrak lama (`email`, `password_hash`, `salt`, `role`, `status`, `nama`, `nomor_wa`, `nominal_override`, `created_at`, `updated_at`, `nim` legacy bila diperlukan).
- `bills`: `user_id`, `periode` (`YYYY-Www` dan legacy `YYYY/MM` tetap diterima), `nominal`, `status`, `kode_konfirmasi`, `waktu_klaim`, `created_at`, `updated_at`.
- `transactions`: `tanggal_iso`, `tipe`, `kategori`, `nominal`, `keterangan`, `user_id?` dan `bill_id?` (jaga kompatibilitas minimal: UI butuh `tanggal_iso/tipe/kategori/nominal/keterangan`).
- `settings`: doc id `app` untuk `periode_tagihan`, `nominal_default`, `qris_static`, `wa_aktif`, `periode_aktif`, `wa_numbers_json`.
- `audit`: collection `audit` untuk log aksi tanpa menyimpan password/hash.

## Facade Swap
- `callAppsScript(action,payload)` tetap ada dan memetakan action string ke fungsi repository.
- Semua Route Handlers tetap import `sheets` dari `src/lib/apps-script.ts` dan tidak perlu diubah.

## Env
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` (handle `\\n` -> `\n`).
- `SESSION_SECRET` tetap.

## Testing
- Vitest: unit test untuk mapper/transform, agregasi summary/dashboard, validasi input status/tipe/nominal, rules split batch generate bills (500/commit), dan audit entries.
