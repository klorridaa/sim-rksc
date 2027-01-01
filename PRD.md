# PRD — SIM Kas Kelas (CIPHER)

Status: living document. Versi ini disusun dari hasil reverse-engineering kode (`sim-rksc-main`) karena dokumentasi asli tidak lengkap. **Validasi ulang dengan pemilik produk** sebelum dipakai sebagai acuan mutlak agen.

## 1. Latar Belakang & Tujuan

Aplikasi pencatatan & pembayaran kas kelas/organisasi kecil yang sebelumnya manual (kemungkinan besar pernah berbasis Google Sheets/Apps Script — lihat jejak nama fungsi `apps-script.ts`, `sheets-contract.ts`). Tujuan produk:
- Menggantikan pencatatan manual kas dengan sistem tagihan otomatis per periode (mingguan/bulanan).
- Mempermudah pembayaran via **QRIS dinamis** (nominal otomatis terisi sesuai tagihan) yang di-generate dari satu QRIS statis milik bendahara/admin.
- Memberi transparansi saldo kas & riwayat transaksi ke seluruh anggota.
- Mempercepat verifikasi pembayaran lewat kode konfirmasi + deep-link WhatsApp ke admin.

## 2. Peran Pengguna (Roles)

| Role | Deskripsi | Akses |
|------|-----------|-------|
| **anggota** (member) | Anggota kelas/organisasi yang wajib bayar kas rutin. | Login, lihat tagihan sendiri, bayar via QRIS, klaim pembayaran, lihat riwayat transaksi kas umum, lihat ringkasan saldo. |
| **admin** | Bendahara/pengurus. | Semua akses anggota + kelola anggota (approve/reject/set nominal custom), verifikasi klaim pembayaran, kelola transaksi manual (masuk/keluar), atur pengaturan (QRIS statis, nomor WA aktif, periode tagihan, nominal default), generate tagihan massal, lihat audit log, ekspor laporan (PDF/Excel/CSV). |

Status akun anggota: `pending` (baru daftar, menunggu approval) → `aktif` (bisa login & transaksi) / `ditolak` (ditolak admin).

## 3. Alur Fitur Utama

### 3.1 Registrasi & Approval
1. Calon anggota isi form register (nama, email, password, opsional NIM).
2. Akun dibuat dengan status `pending`.
3. Admin melihat daftar user pending di panel admin, approve (`aktif`) atau tolak (`ditolak`).
4. User dengan status selain `aktif` tidak bisa login penuh (pending → pesan "menunggu persetujuan"; ditolak → pesan ditolak).

### 3.2 Generate Tagihan Otomatis
1. Setiap periode (mingguan `YYYY-Www` atau bulanan `YYYY/MM`, dihitung di zona waktu WIB), sistem **otomatis** membuat tagihan (`bills`) untuk setiap anggota berstatus `aktif`, sebesar `nominal_override` anggota tsb (jika ada) atau `nominal_default` dari settings.
2. Proses ini dipicu *lazy* — saat ada request apapun ke dashboard/summary (`ensureCurrentPeriodBills`), bukan cron terjadwal (lihat catatan di Architecture & rencana perbaikan Fase 5).
3. Tidak ada duplikasi tagihan untuk kombinasi user+periode yang sama.

### 3.3 Pembayaran (alur anggota)
1. Anggota buka dashboard, lihat tagihan aktif (status `belum_bayar`).
2. Anggota generate QRIS dinamis untuk tagihan tsb (`/api/qris/generate`) → nominal otomatis sesuai tagihan.
3. Anggota transfer via scan QRIS (di luar sistem — QRIS bank/e-wallet pihak ketiga).
4. Anggota klaim pembayaran (`/api/bills/[id]/claim`) → sistem generate **kode konfirmasi 4 karakter** unik, status tagihan berubah jadi `menunggu_verifikasi`.
5. Sistem menyiapkan deep-link WhatsApp berisi pesan siap-kirim (nama, periode, nominal, kode konfirmasi) ke nomor admin aktif — anggota kirim manual via WA beserta bukti transfer (manual, di luar sistem).

### 3.4 Verifikasi Pembayaran (alur admin)
1. Admin melihat daftar tagihan berstatus `menunggu_verifikasi` di halaman Verifikasi.
2. Admin cocokkan kode konfirmasi & bukti transfer (dilihat manual di WhatsApp) dengan data di sistem.
3. Admin approve → status tagihan jadi `lunas`, otomatis tercatat 1 transaksi "masuk" kategori "Iuran Kelas" di buku kas.
4. Admin reject → status tagihan kembali `belum_bayar`, kode konfirmasi & waktu klaim direset (anggota bisa klaim ulang).

### 3.5 Transaksi Manual (kas masuk/keluar di luar iuran)
- Admin bisa mencatat transaksi manual (mis. pengeluaran konsumsi rapat, donasi, dll) lewat `/api/admin/transactions`.
- Admin bisa menghapus transaksi (lihat catatan keamanan di Code Review Findings S4 — perlu diperbaiki agar tidak merusak konsistensi status tagihan).

### 3.6 Pengaturan (Settings)
Admin mengatur (disimpan 1 dokumen `settings/app` di Firestore):
- `periode_tagihan`: `mingguan` atau `bulanan`.
- `nominal_default`: nominal default tagihan per anggota.
- `qris_static`: payload QRIS statis (EMVCo) milik admin — **tidak pernah dikirim ke client**, hanya dipakai server-side untuk generate QRIS dinamis.
- `wa_aktif` / `wa_numbers_json`: nomor WhatsApp admin yang menerima notifikasi klaim.
- `periode_aktif`: dihitung ulang otomatis oleh sistem berbasis tanggal WIB saat ini — field di Firestore adalah cache, bukan sumber kebenaran mutlak.

### 3.7 Dashboard & Ringkasan
- Anggota: saldo kas umum, status tagihan pribadi, riwayat transaksi terbaru (read-only, transparansi kas bersama).
- Admin: semua di atas + jumlah tagihan pending verifikasi, jumlah total anggota aktif, grafik arus kas (`CashflowChart`).

### 3.8 Audit Log
Setiap aksi yang mengubah data (create user, ubah status, ubah nominal, klaim, verifikasi, generate tagihan, ubah settings, transaksi) dicatat di collection `audit` (siapa/kapan/aksi/target/detail), dapat dilihat admin.

### 3.9 Ekspor Laporan
Admin bisa mengekspor data transaksi ke PDF, Excel (`exceljs`), dan CSV.

## 4. Batasan MVP (Out of Scope saat ini)

Agar agen tidak "mengarang fitur", berikut yang **secara eksplisit TIDAK ADA** di kode saat ini dan tidak boleh diasumsikan sudah berjalan tanpa dikerjakan dulu sebagai task terpisah:

- ❌ Verifikasi pembayaran otomatis (tidak ada integrasi payment gateway/webhook bank — semua verifikasi **manual oleh admin** berbasis kode konfirmasi + WhatsApp).
- ❌ Reset password mandiri oleh user (belum ada endpoint/alur — lihat rencana Fase 1.5 di Improvement Prompt).
- ❌ Verifikasi email saat registrasi.
- ❌ Notifikasi push/email otomatis (yang ada hanya deep-link WhatsApp manual, bukan pengiriman otomatis via API WhatsApp Business).
- ❌ Multi-kelas/multi-organisasi dalam satu instance (struktur data saat ini single-tenant: 1 deployment = 1 kas/kelas).
- ❌ Role selain `anggota` dan `admin` (tidak ada "bendahara 2", "ketua kelas", dst secara terpisah).
- ❌ Riwayat perubahan nominal tagihan (jika admin ubah `nominal_override` setelah tagihan dibuat, tagihan yang sudah ada tidak berubah retroaktif — hanya tagihan baru).
- ❌ Pembatalan/pengembalian dana (refund) formal — hanya ada "reject" saat masih status `menunggu_verifikasi`.
- ❌ Rate limiting, CAPTCHA, 2FA (lihat Code Review Findings — direncanakan di Fase 1).

## 5. Metrik Sukses (usulan, perlu konfirmasi pemilik produk)

- Tingkat pembayaran tepat waktu per periode (↑).
- Waktu rata-rata dari klaim → verifikasi admin (↓).
- Jumlah anggota yang butuh bantuan manual (chat WA ke admin di luar fitur) (↓).

## 6. Glosarium Istilah (Bahasa Indonesia domain)

| Istilah | Arti |
|---|---|
| Tagihan (bill) | Kewajiban bayar kas 1 anggota untuk 1 periode tertentu. |
| Periode | Satuan waktu tagihan: kode `YYYY-Www` (mingguan, ISO week) atau `YYYY/MM` (bulanan). |
| Klaim | Anggota menandai "saya sudah bayar", menunggu verifikasi admin. |
| Kode konfirmasi | Kode 4 karakter unik per klaim, dipakai admin mencocokkan bukti transfer. |
| QRIS statis | QRIS asli milik admin/bendahara tanpa nominal (scan berapapun bisa isi manual). |
| QRIS dinamis | Hasil konversi server-side dari QRIS statis + nominal tagihan, agar nominal terisi otomatis saat di-scan. |
| Saldo | `total_masuk - total_keluar` dari seluruh transaksi tercatat. |
