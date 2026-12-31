#!/usr/bin/env node
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import crypto from "node:crypto";

function arg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : "";
}

function required(name, value) {
  if (!value || !String(value).trim()) {
    throw new Error(`${name} wajib diisi (env ${name} atau arg --${name.toLowerCase().replace(/^admin_/, "")})`);
  }
  return String(value).trim();
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, 210_000, 32, "sha256", (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

const email = normalizeEmail(required("ADMIN_EMAIL", process.env.ADMIN_EMAIL || arg("email")));
const password = required("ADMIN_PASSWORD", process.env.ADMIN_PASSWORD || arg("password"));
const nama = required("ADMIN_NAMA", process.env.ADMIN_NAMA || arg("nama"));

if (password.length < 8) throw new Error("ADMIN_PASSWORD minimal 8 karakter");

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY;

if (!projectId || !clientEmail || !privateKey) {
  throw new Error("FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY wajib di-set");
}

const app = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: cert({
        projectId,
        clientEmail,
        privateKey: privateKey.replace(/\\n/g, "\n"),
      }),
    });

const db = getFirestore(app);
const users = db.collection("users");

const existing = await users.where("email", "==", email).limit(1).get();
const { hash, salt } = await hashPassword(password);
const nowIso = new Date().toISOString();

if (existing.empty) {
  const ref = users.doc();
  await ref.set({
    id: ref.id,
    nim: "",
    nama,
    email,
    pin_hash: "",
    salt,
    password_hash: hash,
    role: "admin",
    status: "aktif",
    nomor_wa: "",
    nominal_override: 0,
    created_at: nowIso,
    updated_at: nowIso,
  });
  console.log(`Admin dibuat: ${email} (${ref.id})`);
} else {
  const doc = existing.docs[0];
  await doc.ref.set(
    {
      nama,
      email,
      salt,
      password_hash: hash,
      role: "admin",
      status: "aktif",
      updated_at: nowIso,
    },
    { merge: true }
  );
  console.log(`Admin diperbarui: ${email} (${doc.id})`);
}
