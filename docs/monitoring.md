# Monitoring Uptime (SIM Kas CIPHER)

## Endpoint health
- `GET /api/health`
- `200 {"ok":true,"data":{"status":"ok","firestore":"ok","ts":"..."}}` = sehat
- `503` = gagal (Firestore/config)

## Setup (eksternal)
1. Pilih monitor HTTP (UptimeRobot / Better Stack / Checkly).
2. Buat monitor:
   - URL: `https://<domain-produksi>/api/health`
   - Method: `GET`
   - Interval: 5 menit
   - Expected status: `200`
   - Keyword (opsional): `"firestore":"ok"`
3. Alert: kirim ke WhatsApp/email admin/bendahara.
4. (Opsional) monitor kedua: halaman `/login` status 200.

## Catatan
- Endpoint health melakukan read ringan ke Firestore (`settings/app`).
- Billing otomatis (tanpa cron/generate): periode aktif dihitung dari hari ini (Asia/Jakarta), bill periode aktif dibuat on-demand saat dibutuhkan.
