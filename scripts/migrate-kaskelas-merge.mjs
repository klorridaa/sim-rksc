#!/usr/bin/env node
/**
 * [DEPRECATED / TIDAK DIPAKAI LAGI]
 * Script ini untuk migrasi lama (kaskelas_* -> root collections).
 * Struktur aktif sekarang: settings/app + users + wallets/main/(transactions,bills).
 *
 * JANGAN jalankan di data produksi aktif. Jika benar-benar perlu,
 * jalankan dengan --force dan pahami bahwa target sudah disesuaikan ke
 * wallets/main/transactions (bukan root transactions).
 *
 * Jalankan (hanya jika paham risikonya):
 *   node --env-file=.env.local scripts/migrate-kaskelas-merge.mjs --force
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

if (!process.argv.includes("--force")) {
  console.error("DEPRECATED: script migrasi lama. Struktur aktif sudah wallets/main/*. Jalankan dengan --force hanya jika Anda benar-benar paham dampaknya.");
  process.exit(1);
}

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
if (!projectId || !clientEmail || !privateKey) {
  console.error("Missing FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY");
  process.exit(1);
}
if (!getApps().length) initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
const db = getFirestore();
const nowIso = () => new Date().toISOString();
const toNum = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

const walletRef = db.collection("wallets").doc("main");
const txCol = walletRef.collection("transactions");

async function migrateSettings() {
  const oldSnap = await db.collection("kaskelas_settings").doc("app").get();
  if (!oldSnap.exists) return { migrated: false };
  const x = oldSnap.data() || {};
  const patch = {};
  if (x.start_date) patch.start_date = String(x.start_date);
  if (x.end_date) patch.end_date = String(x.end_date);
  if (x.tahun_ajar) patch.tahun_ajar = String(x.tahun_ajar);
  if (x.mode_periode) patch.mode_periode = String(x.mode_periode);
  const nominal = toNum(x.kas_per_hari);
  if (nominal > 0) patch.nominal_default = nominal;
  if (!Object.keys(patch).length) return { migrated: false };
  await db.collection("settings").doc("app").set({ ...patch, updated_at: nowIso() }, { merge: true });
  return { migrated: true, patch };
}

async function migrateStudents() {
  const snap = await db.collection("kaskelas_students").get();
  let upserted = 0;
  for (const doc of snap.docs) {
    const x = doc.data() || {};
    const nim = String(x.nis ?? x.nim ?? "").trim();
    let ref = null;
    if (x.user_id) {
      const u = await db.collection("users").doc(String(x.user_id)).get();
      if (u.exists) ref = u.ref;
    }
    if (!ref && nim) {
      const byNim = await db.collection("users").where("nim", "==", nim).limit(1).get();
      if (!byNim.empty) ref = byNim.docs[0].ref;
    }
    if (!ref) ref = db.collection("users").doc(String(doc.id).replace(/^u_/, ""));
    const payload = {
      nama: String(x.nama ?? ""),
      nis: nim,
      nim,
      role: "anggota",
      status: x.aktif === false ? "ditolak" : "aktif",
      tanggal_daftar: String(x.tanggal_daftar ?? ""),
    };
    const existing = await ref.get();
    if (existing.exists) {
      const ex = existing.data() || {};
      if (ex.email) delete payload.email;
      if (ex.password_hash) delete payload.password_hash;
      if (ex.salt) delete payload.salt;
    }
    await ref.set(payload, { merge: true });
    upserted++;
  }
  return { count: snap.size, upserted };
}

async function migratePayments() {
  const snap = await db.collection("kaskelas_transactions").get();
  let merged = 0;
  for (const doc of snap.docs) {
    const x = doc.data() || {};
    const ref = txCol.doc(doc.id); // target nested (struktur aktif)
    const existing = await ref.get();
    const payload = {
      id: doc.id,
      tipe: "masuk",
      kategori: String(x.kategori ?? "Kas Harian"),
      nominal: toNum(x.jumlah ?? x.nominal),
      tanggal_iso: String(x.created_at ?? (x.tanggal_bayar ? `${x.tanggal_bayar}T12:00:00.000Z` : nowIso())),
      tanggal_bayar: String(x.tanggal_bayar ?? ""),
      keterangan: String(x.keterangan ?? "Migrasi pembayaran kas"),
      student_id: String(x.student_id ?? ""),
      metode: x.metode === "qris" ? "qris" : "manual",
      cover_dari: String(x.cover_dari ?? ""),
      cover_sampai: String(x.cover_sampai ?? ""),
      hari_cover: Math.max(1, Math.round(toNum(x.hari_cover) || 1)),
      ...(x.bill_id ? { bill_id: String(x.bill_id) } : {}),
      created_at: String(x.created_at ?? nowIso()),
    };
    if (existing.exists) await ref.set(payload, { merge: true });
    else await ref.set(payload);
    merged++;
  }
  return { count: snap.size, merged };
}

async function migrateWithdrawals() {
  const snap = await db.collection("kaskelas_withdrawals").get();
  let merged = 0;
  for (const doc of snap.docs) {
    const x = doc.data() || {};
    const ref = txCol.doc(doc.id); // target nested (struktur aktif)
    const payload = {
      id: doc.id,
      tipe: "keluar",
      kategori: "Penarikan Dompet",
      nominal: toNum(x.jumlah ?? x.nominal),
      tanggal_iso: String(x.created_at ?? (x.tanggal ? `${x.tanggal}T12:00:00.000Z` : nowIso())),
      tanggal_bayar: String(x.tanggal ?? ""),
      keterangan: String(x.alasan ?? x.keterangan ?? "Penarikan dompet"),
      alasan: String(x.alasan ?? ""),
      dibuat_oleh: String(x.dibuat_oleh ?? ""),
      ...(x.actor_id ? { actor_id: String(x.actor_id) } : {}),
      created_at: String(x.created_at ?? nowIso()),
    };
    await ref.set(payload, { merge: true });
    merged++;
  }
  return { count: snap.size, merged };
}

const results = {
  settings: await migrateSettings(),
  students: await migrateStudents(),
  payments: await migratePayments(),
  withdrawals: await migrateWithdrawals(),
};
console.log(JSON.stringify(results, null, 2));
