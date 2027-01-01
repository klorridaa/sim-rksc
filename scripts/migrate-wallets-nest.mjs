#!/usr/bin/env node
/**
 * Migrasi idempotent (SEKALI JALAN): nest wallet/bills/transactions ke wallets/main.
 * - kaskelas_wallet/app -> wallets/main
 * - bills (root) -> wallets/main/bills/{id}
 * - transactions (root) -> wallets/main/transactions/{id}
 *
 * Aman untuk copy idempotent, TAPI jangan jalankan ulang di produksi yang sudah aktif
 * menulis ke wallets/main/* karena bisa "menghidupkan kembali" doc lama dari root.
 *
 * Jalankan:
 *   node --env-file=.env.local scripts/migrate-wallets-nest.mjs --force
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const force = process.argv.includes("--force");
if (!force) {
  console.error("STOP: script ini hanya untuk migrasi sekali jalan. Jalankan ulang dengan --force hanya jika Anda yakin root collections masih sumber data yang benar.");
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

async function copyCollection(srcName, dstCol, label) {
  const snap = await db.collection(srcName).get();
  let n = 0;
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = db.batch();
    const chunk = snap.docs.slice(i, i + 400);
    for (const doc of chunk) {
      batch.set(dstCol.doc(doc.id), doc.data(), { merge: true });
      n++;
    }
    await batch.commit();
  }
  return { [label]: { source: srcName, count: snap.size, copied: n } };
}

async function migrateWalletDoc() {
  const src = await db.collection("kaskelas_wallet").doc("app").get();
  if (!src.exists) return { wallet: { migrated: false, reason: "kaskelas_wallet/app missing" } };
  const data = src.data() || {};
  await db.collection("wallets").doc("main").set(data, { merge: true });
  return { wallet: { migrated: true, keys: Object.keys(data) } };
}

const results = {
  ...(await migrateWalletDoc()),
  ...(await copyCollection("bills", db.collection("wallets").doc("main").collection("bills"), "bills")),
  ...(await copyCollection("transactions", db.collection("wallets").doc("main").collection("transactions"), "transactions")),
};
console.log(JSON.stringify(results, null, 2));
