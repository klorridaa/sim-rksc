# Setup Apps Script — SIM Kas Kelas (CIPHER)

1. Buat Google Spreadsheet baru, lalu buka **Extensions → Apps Script**.
2. Paste isi `apps-script/Code.gs` ke `Code.gs`, simpan.
3. Di **Project Settings → Script Properties**, tambahkan:
   - `APPS_SCRIPT_SECRET` = secret acak panjang (sama dengan `APPS_SCRIPT_SECRET` di Vercel).
   - `SPREADSHEET_ID` = ID spreadsheet (opsional bila `Code.gs` berada di spreadsheet yang sama).
4. **Deploy → New deployment → Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Salin URL `/exec` ke `APPS_SCRIPT_URL` di Vercel.
5. Sheet dibuat otomatis beserta header saat action pertama dipanggil (mirip `initSheets()`): `Users`, `Bills`, `Transactions`, `Settings`, `Audit`.
6. Isi setting awal lewat `settings.update` (atau langsung sheet `Settings`): `periode_tagihan`, `nominal_default`, `qris_static`, `wa_aktif`, `periode_aktif`.
7. Set env Next.js:
   - `APPS_SCRIPT_URL` = URL web app Google Apps Script (`.../exec`).
   - `APPS_SCRIPT_SECRET` = Script Property `APPS_SCRIPT_SECRET` di Apps Script.
   - `SESSION_SECRET` = secret HMAC untuk cookie session.
8. Buat akun admin pertama: panggil `users.create` dengan `role: "admin"`, lalu set `status: "aktif"` lewat `users.setStatus` (PIN di-hash PBKDF2 di sisi Next.js sebelum dikirim).

## Keamanan
- `APPS_SCRIPT_URL` dan `APPS_SCRIPT_SECRET` hanya di server Next.js (tanpa prefix `NEXT_PUBLIC_`).
- Setiap request memuat `{ secret, action, payload }`; secret diverifikasi di `doPost`.
- `qris_static` hanya dikembalikan pada `settings.getAdmin`; `settings.getPublic` menghapusnya.
