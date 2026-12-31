#!/usr/bin/env node
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import crypto from "node:crypto";

const MEMBERS = [
  { nama: "Ade Rasya Al Raffi", nim: "260209008" },
  { nama: "Amrilah Nea Shalawatu", nim: "260209015" },
  { nama: "Aruni Nur Hasna", nim: "260309047" },
  { nama: "Bagas Yanuar Akbari", nim: "260309017" },
  { nama: "Delfi Reinatun Ardana", nim: "260309044" },
  { nama: "Devira Maharani Ardiyanto Saputri", nim: "260109008" },
  { nama: "Fachri Ahsani", nim: "260109011" },
  { nama: "Fadhil Hanafi Abdillah", nim: "260309022" },
  { nama: "Fajar Adi Laksono", nim: "260109013" },
  { nama: "Gesia Yuli Arya Fahriqi", nim: "260309024" },
  { nama: "Hafidzul Ihsan Habibullah", nim: "260209038" },
  { nama: "Hasna Isti Nailah", nim: "260109031" },
  { nama: "Irham Nur Muhammad", nim: "260109016" },
  { nama: "Jhosua Gilberth Menase Rumsowek", nim: "260309011" },
  { nama: "M Fakhrizal Yusuf Ekamarta", nim: "260309007" },
  { nama: "Mahathir Muhamad", nim: "260209027" },
  { nama: "Moh. Nurhilal Ramadan Lato", nim: "260109003" },
  { nama: "Muhammad Anis Fuad Ali", nim: "260209020" },
  { nama: "Muhammad Irsyad Mubarok", nim: "260109019" },
  { nama: "Musthafa Ali Yassin", nim: "260309041" },
  { nama: "Nadif Jidan", nim: "260309030" },
  { nama: "Nafisa Kristal Salsabila", nim: "260209009" },
  { nama: "Oktavia Ambika Ramadhani", nim: "260309019" },
  { nama: "Pandu Majid Nugroho", nim: "260109021" },
  { nama: "Rafania Nafisa Alimin", nim: "260209039" },
  { nama: "Rafifah Rahadatul 'Aisy", nim: "260309027" },
  { nama: "Ravin Gery Putra", nim: "260209032" },
  { nama: "Revan Gery Putra", nim: "260109005" },
  { nama: "Safira Aulia Hafidza", nim: "260309012" },
  { nama: "Syahdan Ardiyansah", nim: "260109025" },
];

const PBKDF2_ITERATIONS = 210_000;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function slug(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function baseEmail(nama) {
  const parts = slug(nama);
  const first = parts[0] || "user";
  return `${first}@cipherc.cc.cd`;
}

function fallbackEmail(nama) {
  const parts = slug(nama);
  const first = parts[0] || "user";
  const second = parts[1] || parts[parts.length - 1] || "user";
  return `${first}.${second}@cipherc.cc.cd`;
}

async function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = await new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, PBKDF2_ITERATIONS, 32, "sha256", (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return { salt: salt.toString("hex"), hash: hash.toString("hex") };
}

function requireEnv(name) {
  const v = process.env[name];
  if (!v || !String(v).trim()) throw new Error(`${name} wajib di-set (jalankan dengan: node --env-file=.env.local scripts/seed-members.mjs)`);
  return String(v);
}

const projectId = requireEnv("FIREBASE_PROJECT_ID");
const clientEmail = requireEnv("FIREBASE_CLIENT_EMAIL");
const privateKey = requireEnv("FIREBASE_PRIVATE_KEY");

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
const usersCol = db.collection("users");

// Resolve unique emails inside this batch.
const usedEmails = new Set();
const planned = MEMBERS.map((m) => {
  const nama = String(m.nama || "").trim();
  const nim = String(m.nim || "").trim();
  if (!nama || !nim) throw new Error(`Data anggota tidak valid: ${JSON.stringify(m)}`);

  let email = normalizeEmail(baseEmail(nama));
  if (usedEmails.has(email)) {
    email = normalizeEmail(fallbackEmail(nama));
  }
  let n = 2;
  const base = email.replace(/@cipherc\.cc\.cd$/, "");
  while (usedEmails.has(email)) {
    email = `${base}${n}@cipherc.cc.cd`;
    n += 1;
  }
  usedEmails.add(email);
  return { nama, nim, email };
});

const nowIso = new Date().toISOString();
const created = [];
const skipped = [];
const toCreate = [];

for (const m of planned) {
  const existing = await usersCol.where("email", "==", m.email).limit(1).get();
  if (!existing.empty) {
    skipped.push({ ...m, reason: "email sudah ada" });
    continue;
  }

  const { hash, salt } = await hashPassword(m.nim); // password awal = NIM
  const ref = usersCol.doc();
  toCreate.push({
    ref,
    data: {
      id: ref.id,
      nim: m.nim,
      nama: m.nama,
      email: m.email,
      pin_hash: "",
      salt,
      password_hash: hash,
      role: "anggota",
      status: "aktif",
      nominal_override: 0,
      dispensasi_nominal: 0,
      created_at: nowIso,
      updated_at: nowIso,
    },
    meta: m,
  });
}

for (let i = 0; i < toCreate.length; i += 500) {
  const chunk = toCreate.slice(i, i + 500);
  const batch = db.batch();
  for (const item of chunk) batch.set(item.ref, item.data);
  await batch.commit();
  for (const item of chunk) created.push(item.meta);
}

console.log("=== Seed Members Selesai ===");
console.log(`Berhasil dibuat : ${created.length}`);
console.log(`Dilewati (skip) : ${skipped.length}`);
console.log("");
console.log("Daftar dibuat:");
for (const m of created) {
  console.log(`- ${m.nama} | ${m.nim} | ${m.email}`);
}
if (skipped.length) {
  console.log("");
  console.log("Daftar dilewati:");
  for (const m of skipped) {
    console.log(`- ${m.nama} | ${m.nim} | ${m.email} (${m.reason})`);
  }
}
