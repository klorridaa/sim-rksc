#!/usr/bin/env node
/**
 * DRY-RUN (read-only): cek duplikasi transaksi per bill_id di wallets/main/transactions.
 * Tidak menulis/menghapus data.
 *
 * Jalankan:
 *   node --env-file=.env.local scripts/check-dupe-tx.mjs
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = (process.env.FIREBASE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
if (!projectId || !clientEmail || !privateKey) {
  console.error("Missing FIREBASE_PROJECT_ID/FIREBASE_CLIENT_EMAIL/FIREBASE_PRIVATE_KEY");
  process.exit(1);
}
if (!getApps().length) initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
const db = getFirestore();

const txCol = db.collection("wallets").doc("main").collection("transactions");
const snap = await txCol.get();

const byBill = new Map();
for (const doc of snap.docs) {
  const x = doc.data() || {};
  const billId = String(x.bill_id ?? "").trim();
  if (!billId) continue;
  const arr = byBill.get(billId) ?? [];
  arr.push({
    id: doc.id,
    tipe: x.tipe ?? null,
    kategori: x.kategori ?? null,
    nominal: x.nominal ?? null,
    voided_at: x.voided_at ?? null,
    tanggal_iso: x.tanggal_iso ?? null,
  });
  byBill.set(billId, arr);
}

const dupes = [...byBill.entries()]
  .filter(([, arr]) => arr.length > 1)
  .map(([bill_id, txs]) => ({ bill_id, count: txs.length, txs }));

console.log(JSON.stringify({
  scanned: snap.size,
  billsWithTx: byBill.size,
  duplicateBillCount: dupes.length,
  duplicates: dupes,
}, null, 2));

if (dupes.length > 0) process.exitCode = 2;
