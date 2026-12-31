# Tahap 3 — Integrasi Backend & Auth (Next.js ↔ Apps Script)

## Konteks
Repo `/root/sim-rksc` (Next.js 16.5.3, Tailwind v4, target Vercel). UI CIPHER sudah jadi; logic saat ini memakai `src/lib/server-mock-api.ts` in-memory dan session `localStorage` di `src/lib/auth.ts`.

File yang disebut di prompt (`apps-script/Code.gs`, `apps-script/SETUP.md`, `src/lib/sheets-contract.ts`, `.env.example`) tidak ada di repo. Kontrak dibuat ulang mengikuti daftar action di prompt, lalu `Code.gs` mengimplementasikannya.

## Tasks
1. Kontrak & env: `src/lib/sheets-contract.ts`, `.env.example`, `apps-script/Code.gs`, `apps-script/SETUP.md`.
2. TDD: `src/lib/__tests__/qris.test.ts` + `src/lib/__tests__/auth.test.ts` (RED), lalu `src/lib/qris.ts` + `src/lib/auth.ts` (GREEN).
3. `src/lib/apps-script.ts`: server-only fetch `APPS_SCRIPT_URL` dengan `{ secret, action, payload }`, cek env, typed wrappers + mapper ke tipe UI.
4. Route handlers baru (23 file), hapus route mock lama yang sudah tergantikan.
5. `src/proxy.ts` (Next.js 16: `middleware.ts` deprecated → `proxy.ts`) proteksi `/dashboard`, `/riwayat`, `/anggota`, `/admin/*`.
6. `src/lib/api-client.ts` + 4 client session consumers + `AuthGate`, `PaymentDrawer`, `QrisPreview`, `AdminSidebar`, `AppShell`, `AdminTopLayout`, `Sidebar` — tanpa ubah estetika CIPHER.
7. Verifikasi: `npm run test`, `npm run lint`, `npm run build`; review keamanan via `caveman-review`.

## Keputusan
- Session: HMAC-SHA256 token di cookie `cipher_session` (`HttpOnly`, `Secure` di production, `SameSite=Lax`). `src/lib/auth.ts` Web Crypto (Edge + Node compatible).
- Admin login lewat `POST /api/auth/login` (baris user `role=admin`), redirect ke `/admin`.
- Bila `APPS_SCRIPT_URL`/`APPS_SCRIPT_SECRET`/`SESSION_SECRET` belum diset: route balas `{ ok:false, error: "..." }` status 503, UI tampilkan error rapi; tidak ada fallback ke mock data di produksi.
- `qris_static` tidak pernah keluar dari server; `/api/qris/generate` hanya balas QR dinamis (data URL / SVG + payload).
