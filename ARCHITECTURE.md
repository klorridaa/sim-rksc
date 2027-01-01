# Architecture.md — SIM Kas Kelas (CIPHER)

## 1. Stack Teknologi

| Layer | Teknologi | Catatan |
|---|---|---|
| Framework | Next.js 16 (App Router) | Memakai konvensi baru `src/proxy.ts` menggantikan `middleware.ts` (deprecated di Next 16). |
| Bahasa | TypeScript | Strict typing; tidak ditemukan `any` di luar test. |
| Database | Firestore (Firebase Admin SDK, server-only) | Tidak ada akses client-side langsung ke Firestore — `firestore.rules` menutup total (`allow read, write: if false`). Semua I/O lewat Admin SDK di Route Handler. |
| Auth | Custom (bukan Firebase Auth / NextAuth) | Password: PBKDF2-SHA256, 210k iterasi, salt 16 byte (Web Crypto). Session: cookie `HttpOnly` + `Secure` + `SameSite=Lax`, payload di-sign HMAC-SHA256, verifikasi `exp` manual. |
| Styling | Tailwind CSS + token warna custom CIPHER | Sebagian warna masih hardcoded hex inline (lihat Design System & rencana refactor). |
| Grafik | Komponen custom (`CashflowChart.tsx`) | — |
| Export | `jspdf` (PDF), `exceljs` (Excel), CSV native | — |
| QR generation | `qrcode` npm package | Dipakai setelah payload EMVCo QRIS dirakit manual di `src/lib/qris.ts`. |
| Testing | Vitest | Cover: auth, qris, repository (Firestore), excel-export, period, server-cache, swr-cache, weekly-bills, apps-script. |
| Deploy | Vercel (region `sin1` — Singapore) | `vercel.json` hanya set region. |

## 2. Struktur Folder (ringkas)

```
src/
  app/
    api/                     # Route Handlers (Next.js App Router) — satu-satunya pintu ke data
      auth/{login,logout,register,me}/route.ts
      bills/{me,[id]/claim}/route.ts
      qris/generate/route.ts
      settings/route.ts
      dashboard/route.ts
      summary/route.ts
      members/public/route.ts
      admin/
        users/{route.ts,[id]/status,[id]/nominal}
        bills/{route.ts,generate,[id]/verify}
        transactions/{route.ts,[id]}
        settings/route.ts
        audit/route.ts
        exports/transactions/excel/route.ts
    login/ register/ dashboard/{admin,anggota,riwayat}/ ...   # Pages (App Router)
  components/
    app/            # Komponen fitur (Admin*, Dashboard*, Payment*, dsb)
    ui/              # Komponen UI generik (Button, dst — kemungkinan shadcn/ui)
  lib/
    auth.ts          # Hash password, session token, requireAuth/requireAdmin, cookie
    firestore.ts     # Init Firebase Admin App + getDb()
    repository.ts    # Satu-satunya layer yang bicara ke Firestore (CRUD + business logic)
    apps-script.ts   # Facade action-dispatch (peninggalan migrasi dari Google Apps Script — lihat catatan di bawah)
    qris.ts          # Parsing TLV EMVCo, CRC16-CCITT, convert statis→dinamis, generate image
    period.ts        # Perhitungan kode periode (ISO week / bulanan) di zona WIB
    weekly-bills.ts  # Helper rekap tunggakan mingguan (client-side logic)
    server-cache.ts  # TTL cache in-memory per-instance (server)
    swr-cache.ts     # TTL cache in-memory (client, stale-while-revalidate UX)
    firestore-batch.ts
    api-response.ts  # runRoute/apiOk/apiErr — wrapper response standar semua route
    sheets-contract.ts # Tipe data Firestore (snake_case) — nama "sheets" = sisa migrasi dari Google Sheets
    app-types.ts     # Tipe data "presentational" (camelCase) untuk frontend, hasil mapping dari sheets-contract
    __tests__/
  proxy.ts           # Next 16 middleware pengganti: cek session + role-based redirect
```

## 3. Arsitektur Layer (alur data)

```
Browser (Client Component)
   │  fetch() via src/lib/api-client.ts
   ▼
Route Handler (src/app/api/**/route.ts)
   │  1. requireAuth() / requireAdmin()  → validasi session cookie
   │  2. readJson() + validasi input
   ▼
sheets.* (src/lib/apps-script.ts)         ← facade, transformasi payload → action string
   │  callAppsScript(action, payload)
   ▼
repository.* (src/lib/repository.ts)      ← satu-satunya kode yang query Firestore
   │
   ▼
Firestore (via firebase-admin, server-only)
```

**Catatan arsitektur penting:** layer `apps-script.ts` (action-dispatch `callAppsScript("x.y", payload)`) adalah **jejak migrasi** dari versi lama yang kemungkinan berbasis Google Apps Script + Google Sheets sebagai backend (terlihat dari penamaan `sheets-contract.ts`, `sheets`, `SheetUser`, dst). Di arsitektur saat ini (Next.js + Firestore penuh), layer ini menambah indirection tanpa manfaat integrasi eksternal lagi. Lihat `02_IMPROVEMENT_PROMPT.md` Fase 3.1 untuk rencana evaluasi penyederhanaan — **jangan hapus tanpa RFC**, karena ini juga berfungsi sebagai "contract layer" yang menstabilkan tipe antara route dan repository.

## 4. Skema Data (Firestore Collections)

Semua collection flat di root (bukan nested), field snake_case (kontrak di `sheets-contract.ts`).

### `users`
| Field | Tipe | Keterangan |
|---|---|---|
| id | string | `u_xxxxxxxx` (uuid v4 slice 8) |
| nim | string | Legacy, opsional |
| nama | string | |
| email | string | Dinormalisasi lowercase+trim, unik |
| pin_hash | string | **Legacy**, auth lama berbasis PIN — tidak dipakai alur login saat ini |
| salt | string | Hex, untuk PBKDF2 |
| password_hash | string | Hex, PBKDF2-SHA256 210k iterasi |
| role | `"anggota" \| "admin"` | |
| status | `"pending" \| "aktif" \| "ditolak"` | |
| nomor_wa | string | |
| nominal_override | number | 0 = pakai `nominal_default` settings |
| created_at | ISO string | |

### `bills`
| Field | Tipe | Keterangan |
|---|---|---|
| id | string | `b_xxxxxxxx` |
| user_id | string | FK ke `users.id` |
| periode | string | `YYYY-Www` atau `YYYY/MM` |
| nominal | number | Snapshot nominal saat tagihan dibuat (tidak berubah retroaktif jika `nominal_override` diubah kemudian) |
| status | `"belum_bayar" \| "menunggu_verifikasi" \| "lunas" \| "ditolak"` | |
| kode_konfirmasi | string | 4 karakter, kosong jika belum diklaim |
| waktu_klaim | ISO string | |
| created_at | ISO string | |

Index implisit dibutuhkan: `(user_id, periode)` unique-check dilakukan via query, bukan Firestore unique constraint asli — **race condition minor mungkin terjadi** jika dua request `bills_create` untuk user+periode sama berbarengan (lihat catatan hardening).

### `transactions`
| Field | Tipe | Keterangan |
|---|---|---|
| id | string | `t_xxxxxxxx` |
| tipe | `"masuk" \| "keluar"` | |
| kategori | string | |
| nominal | number | |
| tanggal_iso | ISO string | |
| keterangan | string | |
| created_at | ISO string | |
| actor_id | string | Siapa yang input (termasuk sistem saat auto dari verifikasi bill) |
| bill_id | string? | **Hanya ada jika transaksi berasal dari `bills_verify(approve)`** — dipakai untuk rencana perbaikan konsistensi hapus transaksi (lihat Improvement Prompt 1.4) |

### `settings` (single doc, id selalu `"app"`)
| Field | Tipe |
|---|---|
| periode_tagihan | `"mingguan" \| "bulanan"` |
| nominal_default | number |
| qris_static | string (payload EMVCo, **server-only**, tidak pernah dikirim ke client via `settings_getPublic`) |
| wa_aktif | string |
| periode_aktif | string (cache — sumber kebenaran sebenarnya dihitung ulang oleh `getPeriodeKodeIni()` tiap request) |
| wa_numbers_json | string (JSON array) |

### `audit`
| Field | Tipe |
|---|---|
| id, waktu_iso, actor_id, action, target, detail | string |

## 5. Alur Autentikasi

1. **Register** (`POST /api/auth/register`): hash password PBKDF2, simpan user status `pending`.
2. **Login** (`POST /api/auth/login`): verifikasi password (timing-safe compare), tolak jika status bukan `aktif`, buat session token (HMAC-signed JSON: `{sub, role, email, exp}`), set sebagai `HttpOnly` cookie.
3. **Tiap request terproteksi**: `requireAuth()` / `requireAdmin()` di `src/lib/auth.ts` baca cookie, verifikasi signature + `exp`, lempar `AuthError` (401/403) jika gagal — ditangkap `api-response.ts` → response JSON konsisten.
4. **Route-level protection (UI)**: `src/proxy.ts` (pengganti `middleware.ts` di Next 16) redirect ke `/login` jika belum login, atau ke `/dashboard` jika bukan admin tapi akses path `/admin/*`. **Ini proteksi UX, bukan satu-satunya proteksi** — proteksi sesungguhnya tetap di tiap Route Handler via `requireAuth`/`requireAdmin`.
5. **Logout**: hapus cookie. Karena token stateless (HMAC, bukan session store), token lama tetap valid secara kriptografis sampai `exp` jika di-copy manual — lihat catatan limitasi di Code Review Findings S8.

## 6. Batas Antar-Lapisan (Contract Boundaries) — Aturan Wajib

1. **`src/lib/repository.ts` adalah SATU-SATUNYA tempat yang boleh memanggil `getDb()` / Firestore API.** Jangan pernah import `firestore.ts` langsung dari route atau komponen.
2. **Route Handler (`api/**/route.ts`) WAJIB memanggil `requireAuth()` atau `requireAdmin()` sebagai baris pertama** dalam `runRoute()` sebelum logika lain — jangan pernah skip, bahkan untuk endpoint yang "kelihatannya" read-only publik (cek dulu apakah memang dimaksud publik, seperti `members/public`).
3. **`qris_static` tidak boleh pernah muncul di response API manapun yang bisa diakses non-admin.** Setiap menambah field baru di `SheetSettings`, cek ulang apakah perlu masuk `SheetPublicSettings` (type `Omit<SheetSettings, "qris_static">` sudah mencegah ini secara tipe — pertahankan pola ini untuk field sensitif baru).
4. **Komponen `"use client"` tidak boleh mengimpor apapun dari `apps-script.ts` atau `repository.ts`** (keduanya server-only, memakai `firebase-admin` yang tidak jalan di browser). Komentar ini sudah ada eksplisit di baris pertama `apps-script.ts` — pertahankan.
5. **Semua mutasi data (create/update/delete) WAJIB menulis 1 entri ke collection `audit`** di operasi yang sama (lihat pola di `repository.ts`) — termasuk fitur baru yang ditambahkan nanti.
6. **Mapping `Sheet* → app-types` (camelCase, presentational) hanya boleh terjadi di `apps-script.ts` (`toMember`, `toBill`, dst)** — jangan lakukan mapping ad-hoc di komponen.

## 7. Keterbatasan Arsitektur yang Disadari (Known Limitations)

- Cache in-memory (`server-cache.ts`, `lastEnsuredPeriod`) tidak dibagi antar-instance serverless Vercel — best-effort per-instance, bukan source of truth.
- Tidak ada scheduler eksternal untuk generate tagihan periode baru — bergantung pada request pertama di periode tsb (lazy trigger). Rencana perbaikan: Vercel Cron (lihat Improvement Prompt Fase 5.2).
- Tidak ada rate limiting bawaan (lihat Improvement Prompt Fase 1.1).
- Session tidak bisa di-revoke dari server (stateless HMAC) — logout hanya menghapus cookie di browser pemilik.
- Reset password admin (`users.resetPassword`) tidak meng-invalidate sesi HMAC yang sudah terbit sebelumnya. Claim `mustChangePassword` di-embed saat token dibuat (bukan dibaca ulang dari DB tiap request), sehingga sesi lama tetap aktif sampai `exp` (7 hari) dan tidak otomatis dipaksa ganti password. Cocok untuk kasus "lupa password"; **bukan** mekanisme respons insiden akun diambil alih (butuh mekanisme revokasi sesi/rotasi secret terpisah).
