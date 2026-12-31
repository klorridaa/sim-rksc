# SIM Kas Kelas (CIPHER) + QRIS Dinamis

<div align="center">
  <img
    src="./public/assets/brand/CIPHER_Main-Logo_On-Navy.png"
    alt="CIPHER Logo"
    width="240"
  />

  <h1>SIM Kas Kelas</h1>
  <p>Sistem Kas Kelas dengan QRIS Statis → Dinamis, verifikasi pembayaran, dan dashboard anggota/admin.</p>
</div>

## Badges

- Next.js 16 (App Router)
- TypeScript
- Tailwind CSS v4
- Cloud Firestore (Firebase Admin SDK, server-side)
- Vercel deployment (Node.js runtime)

## Fitur Utama

### Autentikasi Custom (Email + Password)
- Self-register: status awal `pending`, email lowercase+trim, password minimal 8 karakter + konfirmasi.
- Login: password di-hash dengan Web Crypto PBKDF2 (210.000 iterasi, salt 16 byte), lalu session cookie `HttpOnly` signed (HMAC-SHA256).
- Role: `member` dan `admin`.
- Migrasi non-destructif: dokumen `users` mempertahankan field lama `nim`/`pin_hash` bersama `email`/`password_hash`/`salt`.

### QRIS Statis → Dinamis
- QRIS dinamis dibuat server-side.
- EMVCo TLV TLV parsing + recalculation `CRC16-CCITT`.
- Admin preview QRIS dinamis pakai payload `{ nominal }` (admin-only).
- Statis `qris_static` **tidak pernah dikirim ke client**.

### Alur Verifikasi Pembayaran
- Kode konfirmasi 4 karakter (unambiguous set karakter).
- Deep link WhatsApp: `wa.me/<nomor>?text=<encoded pesan>`.
- Status alur klaim: `menunggu_verifikasi` → `lunas/ditolak`.

### Dashboard Anggota
- `/dashboard`
- `/riwayat` (filter status + tabel)
- `/anggota` (publik)

### Dashboard Admin
- `/admin`
- `/admin/verifikasi`
- `/admin/transaksi`
- `/admin/anggota`
- `/admin/tagihan`
- `/admin/qris`
- `/admin/whatsapp`

### Ekspor Laporan + Grafik SVG
- PDF: `jspdf` + `jspdf-autotable`.
- Excel `.xlsx`: `exceljs`.
- CSV: native Blob.
- Grafik saldo: SVG custom (tanpa `recharts`).

## Tech Stack & Arsitektur

### Teknologi
- Next.js App Router
- Next.js Route Handlers (`src/app/api/**/route.ts`)
- Vercel Node.js runtime
- Cloud Firestore sebagai datastore (Firebase Admin SDK, server-side)
- Vitest (unit test)

### Diagram Alur Singkat

```text
Browser
  → Next.js Route Handler (API / server actions)
    → apps-script.ts facade (action dispatch)
      → repository.ts (Firestore: users, bills, transactions, settings, audit)
        → Response → UI
```

## Struktur Folder & API Endpoints

### Tree Folder Inti

```text
src/
  app/
    api/                 # route handler (REST)
    admin/               # UI admin pages
    dashboard/          # UI member pages
    anggota/            # UI publik anggota
  components/
    app/                # UI building blocks (layout, sidebar, modals)
    ui/                 # shadcn/ui (Table, Tabs, Input, etc.)
  lib/
    apps-script.ts      # facade action dispatch (server-only)
    repository.ts       # implementasi Firestore (CRUD + billing)
    firestore.ts        # init Firebase Admin (singleton)
    auth.ts              # HMAC signed cookie + session
    qris.ts              # QRIS TLV + CRC16
    adminExports.ts     # export CSV/PDF/Excel (client) + route server for Excel
    sheets-contract.ts  # contract types
scripts/
  seed-admin.mjs        # seed admin pertama (one-shot)
  seed-members.mjs      # seed anggota (one-shot)
```

### Ringkas Endpoint API

#### Auth
- `POST /api/auth/login`
- `POST /api/auth/register`
- `GET /api/auth/me`
- `POST /api/auth/logout`

#### Bills
- `GET /api/bills/me`
- `POST /api/bills/[id]/claim`

#### QRIS
- `POST /api/qris/generate`

#### Admin
- `GET /api/admin/bills`
- `POST /api/admin/bills/generate`
- `POST /api/admin/bills/[id]/verify`
- `GET /api/admin/transactions`
- `POST /api/admin/transactions`
- `DELETE /api/admin/transactions/[id]`
- `GET /api/admin/users`
- `PATCH /api/admin/users/[id]/status`
- `PATCH /api/admin/users/[id]/nominal`
- `GET /api/admin/settings`
- `PATCH /api/admin/settings`
- `GET /api/admin/audit`

> Catatan ekspor Excel: `client` memanggil route server
> `POST /api/admin/exports/transactions/excel` untuk menghasilkan `.xlsx`.

## Screenshot Aplikasi

Buat dulu file placeholder di `docs/screenshots/` (siap diganti setelah screenshot nyata).

### Halaman

- Login:

  ![Login](./docs/screenshots/login.svg)

- Dashboard member:

  ![Dashboard](./docs/screenshots/dashboard.svg)

- Admin overview:

  ![Admin](./docs/screenshots/admin.svg)

- Modal preview QRIS dinamis:

  ![QRIS Modal](./docs/screenshots/qris-modal.svg)

## Panduan Setup Lokal, Firestore & Deploy Vercel

### 1) Clone & install

```bash
cd /root/sim-rksc
npm install
```

### 2) Environment

Buat `.env.local` dari `.env.example`.

Wajib:
- `FIREBASE_PROJECT_ID`
- `FIREBASE_CLIENT_EMAIL`
- `FIREBASE_PRIVATE_KEY`
- `SESSION_SECRET`

### 3) Firestore

- Backend pakai Cloud Firestore via `firebase-admin` (server-side). Tidak ada Firebase Auth client.
- Rules client ditutup: `firestore.rules` (`allow read, write: if false;`).
- Seed admin pertama (one-shot):

```bash
FIREBASE_PROJECT_ID="..." FIREBASE_CLIENT_EMAIL="..." FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n" \
ADMIN_EMAIL="admin@example.com" ADMIN_PASSWORD="password-min-8" ADMIN_NAMA="Admin" \
node scripts/seed-admin.mjs
```

### 4) Jalankan

```bash
npm run dev
npm run test
npm run lint
npm run build
```

### 5) Deploy ke Vercel

1. Set environment variables di Vercel:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY` (pakai `\n` escaped)
   - `SESSION_SECRET`
2. Deploy Next.js.
3. Jalankan seed admin sekali (jika belum ada admin).
4. Login admin, pastikan `/admin/*` bisa diakses.

## Keamanan & Design System (CIPHER)

### Keamanan
- `qris_static` hanya keluar dari server melalui `settings.getAdmin`.
- `settings.getPublic` menghapus `qris_static`.
- Session cookie: `HttpOnly`, signed via HMAC SHA-256.
- Route protection via `src/proxy.ts`.
- Grid QRIS dinamis: EMVCo TLV + CRC16-CCITT recompute.

### Palet Warna CIPHER
- `#0F1432`
- `#FF0020`
- `#FFAA01`
- `#FFFFFF`
