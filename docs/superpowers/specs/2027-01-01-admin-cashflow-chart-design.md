# Admin Cashflow TradingView-Style Chart — Design

## Intent
Tambah grafik interaktif “TradingView-style” di Admin Overview (`/admin`) untuk memvisualisasikan Pemasukan, Pengeluaran, dan Saldo Berjalan sinkron penuh dengan filter rentang tanggal Dari–Sampai.

## Goals
- Grafik interaktif: crosshair + tooltip, resize responsif.
- Satu sumber kebenaran untuk range tanggal: pill cepat, input Dari, input Sampai, tabel, KPI, dan ekspor.
- Toggle:
  - Toggle mode: **Saldo (Area)** vs **Arus Kas (Masuk vs Keluar)**.
  - Series toggles untuk: Pemasukan, Pengeluaran, Saldo.
- Tooltip menampilkan: Tanggal, Pemasukan, Pengeluaran, Saldo.
- Empty state chart saat `filtered.length === 0`: dashed `1px` warna `#E8E8EC`, tidak crash.

## Non-Goals / Anti-Goals
- Tidak mengubah kontrak API `/api/dashboard`.
- Tidak mengganti seluruh halaman admin selain integrasi chart & range sinkron.

## Constraints
- Dependency: pakai `lightweight-charts` (sudah ada di `package.json`).
- Komponen chart wajib client: `src/components/CashflowChart.tsx`.
- Tooltip wajib pakai font mono (`JetBrains Mono`) + `tabular-nums`.

## Data Mapping
- Agregasi per tanggal `YYYY-MM-DD` (local date key dari `tanggalISO`).
- Hitung saldo kumulatif (running balance) dari tanggal terawal ke terakhit dalam range.
- Series time axis: `UTCTimestamp` (detik) dari local date key untuk stabilitas crosshair.

## Approach (Dipilih A: sinkron sempurna Dari–Sampai)
- State `range` di `src/app/admin/page.tsx` menjadi satu sumber.
- Pill cepat mengubah `range.from` dan `range.to` sehingga juga mengubah:
  - chart
  - KPI (Saldo Berjalan, Total Masuk, Total Keluar)
  - tabel
  - payload ekspor

## UI/UX
- Toolbar chart berisi:
  - Pill cepat `7H/30H/90H/1T/Semua`.
  - Toggle mode: `Saldo (Area)` vs `Arus Kas`.
  - Series toggles: `Pemasukan`, `Pengeluaran`, `Saldo`.
- Container chart memakai border radius konsisten dan empty state dashed.

## Files
- Create: `src/components/CashflowChart.tsx`
- Modify: `src/app/admin/page.tsx`
- Remove/stop using: `src/components/app/AdminChartKpi.tsx` di halaman admin overview (bukan delete).

## Verification
- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`
- Smoke test: buka `/admin`, pastikan pill cepat mengubah chart+KPI+tabel+ekspor.
