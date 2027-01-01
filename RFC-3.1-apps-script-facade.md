# RFC 3.1 — Layer `apps-script.ts` (action facade)

## Konteks
`src/lib/apps-script.ts` dulunya adapter Google Apps Script. Sekarang backend sudah Firestore (`repository.ts`). Facade masih dipakai semua route: `sheets.*` + mapper (`toMember/toBill/toTransaction/toSettings/toSummary/toDashboard/buildWaLink`).

## Opsi

### A. Pertahankan facade (dipilih)
- Pro: kontrak route stabil, mapper terpusat, perubahan kecil/aman, route tetap tipis, minim regresi.
- Kontra: indirection + nama `apps-script/sheets` menyesatkan historis.

### B. Hapus facade, route panggil `repository` langsung
- Pro: lebih sedikit layer, nama lebih jujur.
- Kontra: refactor banyak route + pindah mapper + risiko regressi/lupa auth pattern; nilai nyata kecil karena facade sudah tipis.

## Keputusan
**Pilih A (pertahankan).**

Alasan: biaya migrasi > manfaat. Facade sekarang adalah contract/mapper layer yang stabil, bukan integrasi eksternal. Tidak ada bug aktif dari layer ini.

## Tindak lanjut (kecil, aman)
- Pertahankan `apps-script.ts` sebagai facade.
- Jangan tambah logic bisnis baru di facade; logic bisnis tetap di `repository.ts`.
- Mapper tetap terpusat (sudah). Jika nanti repo tumbuh besar, rename file bisa dipertimbangkan terpisah (breaking import massal, bukan sekarang).

## Status eksekusi
3.1a RFC ditulis. 3.1b migrasi penghapusan **tidak dieksekusi** sesuai keputusan.
