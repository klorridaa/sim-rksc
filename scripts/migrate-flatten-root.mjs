#!/usr/bin/env node
/**
 * Migrasi idempotent (SEKALI JALAN): flatten wallets/main/* -> root collections.
 * - wallets/main (doc) -> wallet_balance/app
 * - wallets/main/transactions/* -> transactions/*
 * - wallets/main/bills/* -> bills/*
 *
 * Tidak menghapus data sumber. Aman dijalankan ulang (merge/set by id).
 *
 * Jalankan:
 *   node --env-file=.env.local scripts/migrate-flatten-root.mjs --force
 */
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const force = process.argv.includes("--force");
if (!force) {
  console.error("STOP: migrasi sekali jalan. Jalankan dengan --force jika Anda yakin ingin menyalin wallets/main/* ke root collections.");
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

async function copyCollection(srcCol, dstCol, label) {
  const snap = await srcCol.get();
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
  return { [label]: { source: srcCol.path, target: dstCol.path, count: snap.size, copied: n } };
}

async function migrateWalletDoc() {
  const src = await db.collection("wallets").doc("main").get();
  if (!src.exists) return { wallet: { migrated: false, reason: "wallets/main missing" } };
  const data = src.data() || {};
  await db.collection("wallet_balance").doc("app").set(data, { merge: true });
  return { wallet: { migrated: true, source: "wallets/main", target: "wallet_balance/app", keys: Object.keys(data) } };
}

const mainRef = db.collection("wallets").doc("main");
const results = {
  ...(await migrateWalletDoc()),
  ...(await copyCollection(mainRef.collection("transactions"), db.collection("transactions"), "transactions")),
  ...(await copyCollection(mainRef.collection("bills"), db.collection("bills"), "bills")),
};
console.log(JSON.stringify(results, null, 2));
