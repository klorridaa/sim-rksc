# DESIGN_SYSTEM.md — CIPHER

Sumber kebenaran token sudah ada di `src/app/globals.css` (baik — dipertahankan). Dokumen ini merangkum token tsb + pola komponen, ditambah catatan kepatuhan yang perlu diperbaiki (lihat §5).

## 1. Palet Warna Inti (Brand — JANGAN DIUBAH NILAINYA)

| Token CSS | Hex | Peran |
|---|---|---|
| `--color-primary` | `#0F1432` | Navy gelap — teks utama, background elemen gelap, tombol sekunder |
| `--color-danger` | `#FF0020` | Merah — error, status ditolak, aksi destruktif |
| `--color-accent` | `#FFAA01` | Kuning CIPHER — aksi primer (tombol utama), highlight, fokus ring |
| `--color-base` | `#FFFFFF` | Putih — background dasar, teks di atas warna gelap |

**Catatan desain penting:** `.dark` mode di proyek ini **sengaja dibuat tetap terang** (lihat komentar di `globals.css`: *"Tetap terang agar palet CIPHER konsisten"*) — ini keputusan brand yang disengaja, bukan bug. Saat menambah komponen baru, jangan asumsikan akan ada tampilan gelap sungguhan; cukup pastikan komponen memakai token semantic (`--background`, `--foreground`, dst), bukan pastikan "kontras di dark mode" dalam arti literal.

## 2. Token Semantic (dipetakan dari warna inti)

| Token | Light/Default | Peran |
|---|---|---|
| `--background` / `--foreground` | `#FAFAFA` / `#0F1432` | Dasar halaman |
| `--card` / `--card-foreground` | `#FFFFFF` / `#0F1432` | Kartu, panel |
| `--primary` / `--primary-foreground` | `#0F1432` / `#FFFFFF` | Tombol/elemen primer gelap |
| `--accent` / `--accent-foreground` | `#FFAA01` / `#0F1432` | Tombol aksi utama (CTA kuning, teks navy di atasnya) |
| `--destructive` / `--destructive-foreground` | `#FF0020` / `#FFFFFF` | Tombol/badge bahaya |
| `--muted` / `--muted-foreground` | `#FAFAFA` / `#6B6B6B` | Teks sekunder, placeholder |
| `--border` / `--input` | `#E8E8EC` | Garis pembatas, field input |
| `--ring` | `#FFAA01` | Outline fokus (aksesibilitas keyboard) |
| `--chart-1..5` | navy, kuning, biru, hijau, merah | Palet grafik arus kas |
| `--sidebar*` | — | Token khusus sidebar admin/member |
| `--radius` | `0.375rem` (6px) | Radius sudut standar — konsisten dipakai (`rounded-[6px]` terlihat di banyak komponen) |

## 3. Tipografi

| Token | Nilai |
|---|---|
| `--font-display` | `"General Sans", var(--font-sans), ui-sans-serif, system-ui, sans-serif` — dipakai untuk heading/display text |
| Body font | `var(--font-sans)` default Next.js/Tailwind (font sans sistem) |

**Skala** (berdasarkan observasi kelas Tailwind yang dipakai di kode): `text-xs` (label kecil, badge) → `text-sm` (body, form) → `text-2xl font-bold tracking-[-0.03em]` (judul halaman/section, memakai `--font-display`).

## 4. Spacing & Layout

- Radius standar: `rounded-[6px]` (≈ `--radius`) untuk tombol, input, card, alert box.
- Container form/login: `max-w-[420px]`, centered (`mx-auto`).
- Spacing vertikal form: `space-y-4` antar field.
- Height kontrol interaktif utama (tombol submit): `h-11` (44px — sudah sesuai target touch minimal 44px).

## 5. Pola Komponen

| Pola | Contoh | Catatan |
|---|---|---|
| Alert/error inline | `role="alert"` + border+background transparan warna danger (`border-[#FF0020]/30 bg-[#FF0020]/5`) | **Ganti ke token**: gunakan `border-destructive/30 bg-destructive/5` daripada hex literal — lihat §6. |
| Tombol primer | Background `--accent` (kuning), teks `--accent-foreground` (navy), hover sedikit lebih gelap | Pola: `bg-[#FFAA01] text-[#0F1432] hover:bg-[#E59900]` — idealnya `bg-accent text-accent-foreground hover:bg-accent/90`. |
| Status badge | `StatusBadge.tsx` — badge warna berbeda per status (`belum_bayar`/`menunggu_verifikasi`/`lunas`/`ditolak`, dan status user `pending`/`aktif`/`ditolak`) | Pertahankan 1 sumber mapping status→warna di komponen ini, jangan duplikasi logic warna status di tempat lain. |
| Empty state | `EmptyState.tsx` | Pastikan dipakai di **semua** daftar kosong (tabel anggota, transaksi, audit, tagihan) — lihat Code Review Findings F3. |
| Loading skeleton | `LoadingSkeleton.tsx` + `loading.tsx` per-route (Next.js App Router convention) | Pertahankan pola per-route `loading.tsx` untuk fitur baru. |
| Drawer mobile nav | `MobileNav.tsx` / `MobileNavAdmin.tsx` | Navigasi beda untuk role admin vs anggota. |
| Modal konfirmasi | `ConfirmModal.tsx` | Dipakai untuk aksi destruktif (approve/reject, hapus transaksi) — **pastikan aksi hapus transaksi baru (lihat rencana `transactions_void`) juga wajib lewat modal ini, minta alasan (reason) sebagai input tambahan.** |
| Uang/Rupiah | `CurrencyText.tsx` | Satu komponen format mata uang — pertahankan sebagai satu-satunya cara render nominal, jangan `toLocaleString` ad-hoc di komponen baru. |

## 6. Aturan Wajib untuk Kontribusi UI Baru

1. **Jangan tulis hex literal baru di className** (`text-[#0F1432]`, `bg-[#FFAA01]`, dst). Selalu pakai token semantic yang sudah ada (`text-primary`, `bg-accent`, `text-destructive`, dst) — token CSS-nya sudah tersedia di `globals.css`, tinggal dipetakan ke util Tailwind (`@theme` mapping jika belum ada, atau util class custom).
2. Kode yang **sudah ada** dengan hex literal (lihat Code Review Findings F1) adalah utang teknis yang perlu dibereskan bertahap — refactor file-per-file, bukan blok sekaligus, agar mudah di-review.
3. Radius selalu `rounded-[6px]` / token `--radius`, jangan campur dengan radius Tailwind default (`rounded-md`, `rounded-lg`) di komponen baru kecuali memang `shadcn/ui` primitive yang sudah pakai `--radius` secara otomatis.
4. Semua tombol aksi yang memicu network request wajib: `disabled` saat `busy`, teks berubah jadi status progresif (pola yang sudah ada: `"Mohon tunggu…"` saat login) — pertahankan pola kalimat ini (Bahasa Indonesia, elipsis `…`, bukan `...`).
5. Semua form error pakai `role="alert"` + warna destructive token.
6. Cek kontras WCAG AA untuk kombinasi warna baru sebelum merge (lihat Code Review Findings F5) — khususnya teks di atas `--accent` (kuning) dan state `disabled`.
7. Komponen besar (>200 baris) yang campur logic+render adalah sinyal untuk dipecah jadi hook + komponen presentational (lihat Code Review Findings F2) — jangan tambah lagi ke komponen yang sudah gemuk (`CashflowChart.tsx`, `MemberPaymentPanel.tsx`), buat file baru.

## 7. Bahasa & Nada Microcopy

- Semua teks UI Bahasa Indonesia, gaya semi-formal, ringkas.
- Pesan error: jelas & actionable (contoh baik yang sudah ada: `"Akun menunggu persetujuan admin"`, `"Tagihan tidak bisa diklaim dari status ..."`).
- Sapaan: "Halo Admin, ..." untuk pesan WhatsApp otomatis — pertahankan nada ini untuk template pesan baru.
