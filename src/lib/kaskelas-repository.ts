// Server-only. Koleksi Firestore untuk fitur penuh xDzaky/KasKelas (tanpa localStorage).
import { getDb } from "@/lib/firestore";
import { ValidationError } from "@/lib/errors";
import { cached, invalidatePrefix } from "@/lib/ttl-cache";
import { toNumberOrZero } from "@/lib/format";
import {
  DEFAULT_KASKELAS_SETTINGS,
  buildDailyStatusMatrix,
  buildKasTrendData,
  buildRecapData,
  buildWeeklyStatusMatrix,
  calculateCoverageISO,
  formatShortDate,
  getExpectedWorkingDays,
  todayWibISO,
  validateKaskelasSettings,
  type KasPayment,
  type KaskelasSettings,
  type KaskelasStudent,
  type KaskelasWithdrawal,
  type KaskelasSnapshot,
  type RecapItem,
} from "@/lib/kaskelas-logic";

const COL = {
  students: "kaskelas_students",
  payments: "kaskelas_transactions",
  withdrawals: "kaskelas_withdrawals",
  wallet: "kaskelas_wallet",
  settings: "kaskelas_settings",
  legacyTransactions: "transactions",
  audit: "audit",
} as const;

const nowIso = () => new Date().toISOString();
const uid = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

function defaultSettings(): KaskelasSettings {
  const today = todayWibISO();
  const year = today.slice(0, 4);
  return {
    ...DEFAULT_KASKELAS_SETTINGS,
    start_date: `${year}-${today.slice(5, 7)}-01`,
    end_date: `${year}-12-31`,
    tahun_ajar: year,
  };
}

function mapStudent(doc: FirebaseFirestore.DocumentSnapshot): KaskelasStudent {
  const x = (doc.data() ?? {}) as FirebaseFirestore.DocumentData;
  return {
    id: String(doc.id),
    nama: String(x.nama ?? ""),
    nis: String(x.nis ?? ""),
    aktif: x.aktif !== false,
    tanggal_daftar: String(x.tanggal_daftar ?? ""),
    ...(x.user_id ? { user_id: String(x.user_id) } : {}),
  };
}

function mapPayment(doc: FirebaseFirestore.QueryDocumentSnapshot): KasPayment {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  return {
    id: String(doc.id),
    student_id: String(x.student_id ?? ""),
    tanggal_bayar: String(x.tanggal_bayar ?? ""),
    jumlah: toNumberOrZero(x.jumlah),
    metode: x.metode === "qris" ? "qris" : "manual",
    cover_dari: String(x.cover_dari ?? ""),
    cover_sampai: String(x.cover_sampai ?? ""),
    hari_cover: Math.max(1, Math.round(toNumberOrZero(x.hari_cover) || 1)),
    ...(x.bill_id ? { bill_id: String(x.bill_id) } : {}),
    created_at: String(x.created_at ?? ""),
  };
}

function mapWithdrawal(doc: FirebaseFirestore.QueryDocumentSnapshot): KaskelasWithdrawal {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  return {
    id: String(doc.id),
    tanggal: String(x.tanggal ?? ""),
    jumlah: toNumberOrZero(x.jumlah),
    alasan: String(x.alasan ?? ""),
    dibuat_oleh: String(x.dibuat_oleh ?? ""),
    ...(x.actor_id ? { actor_id: String(x.actor_id) } : {}),
    created_at: String(x.created_at ?? ""),
  };
}

async function audit(actor_id: string, action: string, target: string, detail: string) {
  await getDb().collection(COL.audit).add({
    id: uid("a"),
    waktu_iso: nowIso(),
    actor_id: actor_id || "admin",
    action,
    target,
    detail,
  });
}

export function invalidateKaskelasCache(): void {
  invalidatePrefix("kaskelas:");
}

export async function getKaskelasSettings(): Promise<KaskelasSettings> {
  return cached("kaskelas:settings", 10_000, async () => {
    const db = getDb();
    const ref = db.collection(COL.settings).doc("app");
    const snap = await ref.get();
    const def = defaultSettings();
    if (!snap.exists) await ref.set(def);
    const x = (snap.exists ? (snap.data() as FirebaseFirestore.DocumentData) : (def as unknown as FirebaseFirestore.DocumentData));

    // Sumber kebenaran nominal/mode: settings/app (pengaturan aktif Firestore).
    const mainSnap = await db.collection("settings").doc("app").get();
    const main = (mainSnap.exists ? (mainSnap.data() as FirebaseFirestore.DocumentData) : {}) as FirebaseFirestore.DocumentData;
    const nominal = toNumberOrZero(main.nominal_default ?? x.kas_per_hari);
    const modeRaw = String(main.periode_tagihan ?? x.mode_periode ?? "").toLowerCase();
    const mode_periode: "harian" | "mingguan" = modeRaw === "mingguan" ? "mingguan" : modeRaw === "harian" ? "harian" : "harian";

    return {
      kas_per_hari: nominal > 0 ? nominal : (toNumberOrZero(x.kas_per_hari) || 1000),
      start_date: String(x.start_date || def.start_date),
      end_date: String(x.end_date || def.end_date),
      tahun_ajar: String(x.tahun_ajar || def.tahun_ajar),
      mode_periode,
    };
  });
}

export async function listKaskelasStudents(): Promise<KaskelasStudent[]> {
  const db = getDb();
  const snap = await db.collection(COL.students).get();
  const students = snap.docs.map(mapStudent).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  if (students.length > 0) return students;

  // Fallback sinkron: pakai akun anggota terdaftar bila kaskelas_students belum ada.
  const usersSnap = await db.collection("users").where("role", "==", "anggota").get();
  return usersSnap.docs
    .map((d) => {
      const x = d.data() as FirebaseFirestore.DocumentData;
      const status = String(x.status ?? "aktif");
      return {
        id: String(d.id),
        nama: String(x.nama ?? x.email ?? "Anggota"),
        nis: String(x.nim ?? ""),
        aktif: status !== "ditolak" && status !== "nonaktif",
        tanggal_daftar: String(x.created_at ?? ""),
        user_id: String(d.id),
      } satisfies KaskelasStudent;
    })
    .filter((s) => s.aktif)
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

function isoDateOnly(value: string): string {
  const s = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return todayWibISO();
  return new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function listLegacyKasPayments(settings: KaskelasSettings): Promise<KasPayment[]> {
  const db = getDb();
  const [txSnap, billsSnap] = await Promise.all([
    db.collection(COL.legacyTransactions).where("tipe", "==", "masuk").get(),
    db.collection("bills").get(),
  ]);
  const billUserById = new Map<string, string>();
  for (const d of billsSnap.docs) {
    const x = d.data() as FirebaseFirestore.DocumentData;
    billUserById.set(String(d.id), String(x.user_id ?? ""));
  }
  const perDay = Math.max(1, toNumberOrZero(settings.kas_per_hari) || 1000);
  return txSnap.docs
    .map((d) => {
      const x = d.data() as FirebaseFirestore.DocumentData;
      if (x.voided_at) return null;
      const jumlah = toNumberOrZero(x.nominal);
      const tanggal = isoDateOnly(String(x.tanggal_iso ?? x.created_at ?? ""));
      const billId = String(x.bill_id ?? "");
      const student_id = (billId && billUserById.get(billId)) || String(x.actor_id ?? "") || "unknown";
      const hariCover = Math.max(1, Math.round(jumlah / perDay));
      return {
        id: String(d.id),
        student_id,
        tanggal_bayar: tanggal,
        jumlah,
        metode: billId ? "qris" : "manual",
        cover_dari: tanggal,
        cover_sampai: tanggal,
        hari_cover: hariCover,
        ...(billId ? { bill_id: billId } : {}),
        created_at: String(x.created_at ?? x.tanggal_iso ?? ""),
      } satisfies KasPayment;
    })
    .filter((p): p is KasPayment => !!p && p.jumlah > 0)
    .sort((a, b) => String(b.tanggal_bayar).localeCompare(String(a.tanggal_bayar)));
}

async function listLegacyWithdrawals(): Promise<KaskelasWithdrawal[]> {
  const db = getDb();
  const snap = await db.collection(COL.legacyTransactions).where("tipe", "==", "keluar").get();
  return snap.docs
    .map((d) => {
      const x = d.data() as FirebaseFirestore.DocumentData;
      if (x.voided_at) return null;
      return {
        id: String(d.id),
        tanggal: isoDateOnly(String(x.tanggal_iso ?? x.created_at ?? "")),
        jumlah: toNumberOrZero(x.nominal),
        alasan: String(x.keterangan ?? x.kategori ?? "Pengeluaran"),
        dibuat_oleh: String(x.actor_id ?? "admin"),
        ...(x.actor_id ? { actor_id: String(x.actor_id) } : {}),
        created_at: String(x.created_at ?? x.tanggal_iso ?? ""),
      } satisfies KaskelasWithdrawal;
    })
    .filter((w): w is KaskelasWithdrawal => !!w && w.jumlah > 0)
    .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
}

export async function listKasPayments(): Promise<KasPayment[]> {
  const snap = await getDb().collection(COL.payments).get();
  const rows = snap.docs.map(mapPayment).sort((a, b) => String(b.tanggal_bayar).localeCompare(String(a.tanggal_bayar)));
  if (rows.length > 0) return rows;
  const settings = await getKaskelasSettings();
  return listLegacyKasPayments(settings);
}

export async function listKaskelasWithdrawals(): Promise<KaskelasWithdrawal[]> {
  const snap = await getDb().collection(COL.withdrawals).get();
  const rows = snap.docs.map(mapWithdrawal).sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
  if (rows.length > 0) return rows;
  return listLegacyWithdrawals();
}

export async function getDompetBalance(): Promise<number> {
  const db = getDb();
  const ref = db.collection(COL.wallet).doc("app");
  const snap = await ref.get();
  if (snap.exists) return Math.max(0, toNumberOrZero((snap.data() as FirebaseFirestore.DocumentData).dompet));
  // Rekonstruksi bila dokumen dompet belum ada (misal data import lama).
  const [payments, withdrawals] = await Promise.all([listKasPayments(), listKaskelasWithdrawals()]);
  const saldo = payments.reduce((s, p) => s + p.jumlah, 0) - withdrawals.reduce((s, w) => s + w.jumlah, 0);
  await ref.set({ dompet: Math.max(0, saldo), updated_at: nowIso() });
  return Math.max(0, saldo);
}

export async function updateKaskelasSettings(patch: Partial<KaskelasSettings>, actor_id: string): Promise<KaskelasSettings> {
  const current = await getKaskelasSettings();
  const next: KaskelasSettings = { ...current, ...patch };
  const error = validateKaskelasSettings(next);
  if (error) throw new ValidationError(error);
  const mode_periode: "harian" | "mingguan" = next.mode_periode === "mingguan" ? "mingguan" : "harian";
  const clean: KaskelasSettings = {
    kas_per_hari: Math.round(next.kas_per_hari),
    start_date: next.start_date,
    end_date: next.end_date,
    tahun_ajar: String(next.tahun_ajar).trim(),
    mode_periode,
  };

  await getDb().collection(COL.settings).doc("app").set(clean);
  // Jaga agar nominal tagihan QRIS mengikuti kas per hari yang baru.
  const mainPatch: Record<string, unknown> = { nominal_default: clean.kas_per_hari };
  // Jangan overwrite mode utama kecuali eksplisit dikirim.
  if (patch.mode_periode) mainPatch.periode_tagihan = mode_periode;
  await getDb().collection("settings").doc("app").set(mainPatch, { merge: true });
  invalidatePrefix("kaskelas:");
  invalidatePrefix("settings:");
  await audit(actor_id, "kaskelas.settings.update", "Settings", JSON.stringify(clean));
  return clean;
}

export async function createKaskelasStudent(p: { nama: string; nis: string; aktif?: boolean }, actor_id: string): Promise<KaskelasStudent> {
  const nama = String(p.nama || "").trim();
  const nis = String(p.nis || "").trim();
  if (!nama || !nis) throw new ValidationError("Nama dan No Absen wajib diisi");

  const db = getDb();
  const linked = await db.collection("users").where("nim", "==", nis).limit(1).get();
  const id = uid("STD");
  const student: KaskelasStudent = {
    id,
    nama,
    nis,
    aktif: p.aktif !== false,
    tanggal_daftar: todayWibISO(),
    ...(linked.empty ? {} : { user_id: String(linked.docs[0].id) }),
  };
  await db.collection(COL.students).doc(id).set(student);
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.students.create", id, `${nama}|${nis}`);
  return student;
}

export async function updateKaskelasStudent(
  id: string,
  patch: { nama?: string; nis?: string; aktif?: boolean },
  actor_id: string
): Promise<KaskelasStudent> {
  const db = getDb();
  const ref = db.collection(COL.students).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ValidationError("Siswa tidak ditemukan");
  const clean: Partial<KaskelasStudent> = {};
  if (patch.nama !== undefined) {
    if (!String(patch.nama).trim()) throw new ValidationError("Nama wajib diisi");
    clean.nama = String(patch.nama).trim();
  }
  if (patch.nis !== undefined) {
    if (!String(patch.nis).trim()) throw new ValidationError("No Absen wajib diisi");
    clean.nis = String(patch.nis).trim();
  }
  if (patch.aktif !== undefined) clean.aktif = patch.aktif === true;
  await ref.set(clean, { merge: true });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.students.update", id, JSON.stringify(clean));
  const updated = await ref.get();
  return mapStudent(updated as unknown as FirebaseFirestore.QueryDocumentSnapshot);
}

export async function deleteKaskelasStudent(id: string, actor_id: string): Promise<{ id: string }> {
  const db = getDb();
  const ref = db.collection(COL.students).doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ValidationError("Siswa tidak ditemukan");
  await ref.delete();
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.students.delete", id, String((snap.data() as FirebaseFirestore.DocumentData).nama ?? ""));
  return { id };
}

export async function recordKasPayment(p: {
  student_id: string;
  jumlah: number;
  metode?: "manual" | "qris";
  bill_id?: string;
  actor_id: string;
}): Promise<KasPayment> {
  const db = getDb();
  const settings = await getKaskelasSettings();
  const jumlah = toNumberOrZero(p.jumlah);
  const minimum = settings.kas_per_hari || 1000;
  const unit = (settings.mode_periode ?? "harian") === "mingguan" ? "minggu" : "hari";
  if (jumlah < minimum) throw new ValidationError(`Nominal minimal setara 1 ${unit} kas (Rp ${minimum.toLocaleString("id-ID")})`);

  const metode = p.metode === "qris" ? "qris" : "manual";
  const tanggalBayar = todayWibISO();
  const paymentId = uid("KAS");

  // Resolve siswa: doc kaskelas_students, lalu by user_id/nis, lalu fallback users (seed).
  const rawId = String(p.student_id || "").trim();
  if (!rawId) throw new ValidationError("Siswa tidak ditemukan");
  let studentRef = db.collection(COL.students).doc(rawId);
  let studentSnap = await studentRef.get();
  if (!studentSnap.exists) {
    const byUser = await db.collection(COL.students).where("user_id", "==", rawId).limit(1).get();
    if (!byUser.empty) { studentSnap = byUser.docs[0]; studentRef = studentSnap.ref; }
  }
  if (!studentSnap.exists) {
    const byNis = await db.collection(COL.students).where("nis", "==", rawId).limit(1).get();
    if (!byNis.empty) { studentSnap = byNis.docs[0]; studentRef = studentSnap.ref; }
  }
  if (!studentSnap.exists) {
    const userSnap = await db.collection("users").doc(rawId).get();
    let userDoc = userSnap.exists ? userSnap : null;
    if (!userDoc) {
      const byNim = await db.collection("users").where("nim", "==", rawId).limit(1).get();
      if (!byNim.empty) userDoc = byNim.docs[0];
    }
    if (!userDoc) throw new ValidationError("Siswa tidak ditemukan");
    const u = userDoc.data() as FirebaseFirestore.DocumentData;
    const status = String(u.status ?? "aktif");
    const seededId = String(userDoc.id);
    const seeded: KaskelasStudent = {
      id: seededId,
      nama: String(u.nama ?? u.email ?? "Anggota"),
      nis: String(u.nim ?? ""),
      aktif: status !== "ditolak" && status !== "nonaktif",
      tanggal_daftar: String(u.created_at ?? todayWibISO()),
      user_id: seededId,
    };
    studentRef = db.collection(COL.students).doc(seededId);
    await studentRef.set(seeded, { merge: true });
    invalidateKaskelasCache();
    studentSnap = await studentRef.get();
  }
  const result = await db.runTransaction(async (tx) => {
    const freshSnap = await tx.get(studentRef);
    if (!freshSnap.exists) throw new ValidationError("Siswa tidak ditemukan");
    const student = mapStudent(freshSnap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
    if (!student.aktif) throw new ValidationError("Siswa nonaktif tidak bisa menerima pembayaran kas");

    const ownSnap = await tx.get(db.collection(COL.payments).where("student_id", "==", student.id));
    const payments = ownSnap.docs.map(mapPayment);
    const hariCover = Math.max(1, Math.floor(jumlah / minimum));
    const coverage = calculateCoverageISO({
      studentId: student.id,
      tanggalBayar,
      hariCover,
      payments,
      settings,
    });

    const payment: KasPayment = {
      id: paymentId,
      student_id: student.id,
      tanggal_bayar: tanggalBayar,
      jumlah,
      metode,
      cover_dari: coverage.coverDari,
      cover_sampai: coverage.coverSampai,
      hari_cover: hariCover,
      ...(p.bill_id ? { bill_id: String(p.bill_id) } : {}),
      created_at: nowIso(),
    };

    const walletRef = db.collection(COL.wallet).doc("app");
    const walletSnap = await tx.get(walletRef);
    const current = walletSnap.exists ? toNumberOrZero((walletSnap.data() as FirebaseFirestore.DocumentData).dompet) : 0;
    tx.set(walletRef, { dompet: current + jumlah, updated_at: nowIso() }, { merge: true });
    tx.set(db.collection(COL.payments).doc(paymentId), payment);

    // QRIS verify sudah membuat transaksi masuk di repository.bills_verify; hindari dobel hitung.
    if (metode !== "qris") {
      const txId = uid("t");
      tx.set(db.collection(COL.legacyTransactions).doc(txId), {
        id: txId,
        tipe: "masuk",
        kategori: "Kas Harian",
        nominal: jumlah,
        tanggal_iso: nowIso(),
        keterangan: `Kas harian ${student.nama} (${formatShortDate(coverage.coverDari)} - ${formatShortDate(coverage.coverSampai)})`,
        created_at: nowIso(),
        actor_id: p.actor_id || "admin",
      });
    }

    return payment;
  });

  invalidateKaskelasCache();
  await audit(p.actor_id, "kaskelas.kas.record", result.id, `${result.student_id}|${result.jumlah}|${result.cover_dari}..${result.cover_sampai}|${metode}`);
  return result;
}

export async function createKaskelasWithdrawal(p: {
  tanggal: string;
  jumlah: number;
  alasan: string;
  dibuat_oleh: string;
  actor_id: string;
}): Promise<KaskelasWithdrawal> {
  const jumlah = toNumberOrZero(p.jumlah);
  const alasan = String(p.alasan || "").trim();
  const dibuatOleh = String(p.dibuat_oleh || "").trim();
  const tanggal = String(p.tanggal || todayWibISO());
  if (!tanggal || !jumlah || !alasan || !dibuatOleh) throw new ValidationError("Lengkapi data penarikan");
  if (jumlah <= 0) throw new ValidationError("Nominal penarikan harus positif");

  const db = getDb();
  const id = uid("WD");
  const entry: KaskelasWithdrawal = { id, tanggal, jumlah, alasan, dibuat_oleh: dibuatOleh, ...(p.actor_id ? { actor_id: p.actor_id } : {}), created_at: nowIso() };

  await db.runTransaction(async (tx) => {
    const walletRef = db.collection(COL.wallet).doc("app");
    const walletSnap = await tx.get(walletRef);
    const current = walletSnap.exists ? toNumberOrZero((walletSnap.data() as FirebaseFirestore.DocumentData).dompet) : 0;
    if (jumlah > current) throw new ValidationError("Saldo dompet tidak mencukupi");
    tx.set(walletRef, { dompet: current - jumlah, updated_at: nowIso() }, { merge: true });
    tx.set(db.collection(COL.withdrawals).doc(id), entry);
    const txId = uid("t");
    tx.set(db.collection(COL.legacyTransactions).doc(txId), {
      id: txId,
      tipe: "keluar",
      kategori: "Penarikan Dompet",
      nominal: jumlah,
      tanggal_iso: `${tanggal}T12:00:00.000Z`,
      keterangan: `${alasan} (${dibuatOleh})`,
      created_at: nowIso(),
      actor_id: p.actor_id || "admin",
    });
  });

  invalidateKaskelasCache();
  await audit(p.actor_id, "kaskelas.withdrawals.create", id, `${jumlah}|${alasan}`);
  return entry;
}

// Dipanggil saat admin menyetujui tagihan QRIS (bills.verify approve).
export async function recordQrisApprovalPayment(bill: {
  id: string;
  user_id: string;
  nominal: number;
}, actor_id: string): Promise<void> {
  const db = getDb();
  const byUser = await db.collection(COL.students).where("user_id", "==", bill.user_id).limit(1).get();
  let studentId = byUser.empty ? "" : String(byUser.docs[0].id);
  if (!studentId) {
    const userSnap = await db.collection("users").doc(bill.user_id).get();
    if (!userSnap.exists) return;
    const u = userSnap.data() as FirebaseFirestore.DocumentData;
    const nim = String(u.nim ?? "");
    if (nim) {
      const byNis = await db.collection(COL.students).where("nis", "==", nim).limit(1).get();
      if (!byNis.empty) {
        studentId = String(byNis.docs[0].id);
        await db.collection(COL.students).doc(studentId).set({ user_id: bill.user_id }, { merge: true });
      }
    }
    if (!studentId) {
      studentId = uid("STD");
      await db.collection(COL.students).doc(studentId).set({
        id: studentId,
        nama: String(u.nama ?? ""),
        nis: nim,
        aktif: true,
        tanggal_daftar: todayWibISO(),
        user_id: bill.user_id,
      });
    }
    invalidateKaskelasCache();
  }
  const student = mapStudent(await db.collection(COL.students).doc(studentId).get());
  if (!student.aktif) return;
  await recordKasPayment({
    student_id: student.id,
    jumlah: bill.nominal,
    metode: "qris",
    bill_id: bill.id,
    actor_id,
  });
}

// Dipanggil saat transaksi iuran QRIS dibatalkan (void).
export async function revertQrisApprovalPayment(billId: string, actor_id: string): Promise<void> {
  const db = getDb();
  const snap = await db.collection(COL.payments).where("bill_id", "==", String(billId)).limit(1).get();
  if (snap.empty) return;
  const doc = snap.docs[0];
  const jumlah = toNumberOrZero((doc.data() as FirebaseFirestore.DocumentData).jumlah);
  await db.runTransaction(async (tx) => {
    const walletRef = db.collection(COL.wallet).doc("app");
    const walletSnap = await tx.get(walletRef);
    const current = walletSnap.exists ? toNumberOrZero((walletSnap.data() as FirebaseFirestore.DocumentData).dompet) : 0;
    tx.set(walletRef, { dompet: Math.max(0, current - jumlah), updated_at: nowIso() }, { merge: true });
    tx.delete(doc.ref);
  });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.kas.revert_qris", billId, String(jumlah));
}

async function listActiveMemberStudents(): Promise<KaskelasStudent[]> {
  // Sumber agregat aman: users anggota aktif. Jangan expose email/wa/password/salt.
  const snap = await getDb().collection("users").where("role", "==", "anggota").where("status", "==", "aktif").get();
  return snap.docs.map((doc) => {
    const x = doc.data() as FirebaseFirestore.DocumentData;
    const nis = String(x.nim ?? x.nis ?? x.no_absen ?? "");
    return {
      id: `u_${doc.id}`,
      nama: String(x.nama ?? ""),
      nis,
      aktif: true,
      tanggal_daftar: String(x.created_at ?? ""),
      user_id: String(doc.id),
    };
  });
}

function mergeStudents(primary: KaskelasStudent[], fromUsers: KaskelasStudent[]): KaskelasStudent[] {
  const byUser = new Map<string, KaskelasStudent>();
  const byNis = new Map<string, KaskelasStudent>();
  for (const s of primary) {
    if (s.user_id) byUser.set(String(s.user_id), s);
    if (s.nis) byNis.set(String(s.nis).trim(), s);
  }
  const merged = [...primary];
  for (const u of fromUsers) {
    const hit = (u.user_id && byUser.get(u.user_id)) || (u.nis && byNis.get(String(u.nis).trim()));
    if (hit) {
      // Lengkapi link user_id / nama/nis kosong pada record kaskelas lama.
      if (!hit.user_id && u.user_id) hit.user_id = u.user_id;
      if (!hit.nama && u.nama) hit.nama = u.nama;
      if (!hit.nis && u.nis) hit.nis = u.nis;
      continue;
    }
    merged.push(u);
  }
  // Hanya siswa aktif untuk monitor/totals.
  return merged.filter((s) => s.aktif !== false).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

export async function getKaskelasSnapshot(): Promise<KaskelasSnapshot> {
  return cached("kaskelas:snapshot", 10_000, async () => {
    const settings = await getKaskelasSettings();
    const [rawStudents, payments, withdrawals, userStudents] = await Promise.all([
      listKaskelasStudents(),
      listKasPayments(),
      listKaskelasWithdrawals(),
      listActiveMemberStudents(),
    ]);
    // Gabung kaskelas_students + users anggota aktif agar total/lunas/belum selalu mencakup semua siswa.
    const students = mergeStudents(rawStudents, userStudents);
    // Dompet dihitung dari sumber aktual (payments-withdrawals) agar konsisten untuk semua role.
    const dompet = Math.max(0, payments.reduce((s, p) => s + p.jumlah, 0) - withdrawals.reduce((s, w) => s + w.jumlah, 0));
    const todayISO = todayWibISO();
    const recap = buildRecapData({ students, payments, settings, todayISO });
    const workingDays = getExpectedWorkingDays(settings, todayISO);
    const activeStudents = students.filter((s) => s.aktif).length;
    const expectedKas = activeStudents * (settings.kas_per_hari || 1000) * workingDays;
    const progressPercent = expectedKas > 0 ? Math.min(Math.round((dompet / expectedKas) * 100), 100) : 0;
    const daily = buildDailyStatusMatrix({ students, payments, settings, todayISO });
    const weekly = buildWeeklyStatusMatrix({ students, payments, settings, todayISO });
    const recapById = new Map(recap.map((r) => [r.studentId, r]));
    const enrichedWeekly = {
      ...weekly,
      rows: weekly.rows.map((row) => ({
        ...row,
        outstandingAmount: recapById.get(row.studentId)?.outstandingAmount ?? 0,
        coverSampai: recapById.get(row.studentId)?.coverSampai ?? null,
      })),
    };
    return {
      settings,
      students,
      payments,
      withdrawals,
      dompet,
      saldoKas: dompet,
      totalSiswa: students.length,
      activeStudents,
      workingDays,
      expectedKas,
      progressPercent,
      recap,
      topDebtors: recap.filter((r) => r.outstandingAmount > 0).slice(0, 3),
      latestPayments: [...payments].sort((a, b) => String(b.tanggal_bayar).localeCompare(String(a.tanggal_bayar))).slice(0, 5),
      trend: buildKasTrendData(payments, withdrawals, 7),
      statusMatrix: enrichedWeekly,
      dailyMatrix: daily,
    };
  });
}

export async function exportKaskelasBackup() {
  const [students, payments, withdrawals, settings, dompet] = await Promise.all([
    listKaskelasStudents(),
    listKasPayments(),
    listKaskelasWithdrawals(),
    getKaskelasSettings(),
    getDompetBalance(),
  ]);
  return {
    students,
    transactions: payments,
    withdrawHistory: withdrawals,
    settings,
    wallets: { dompet },
    exported_at: nowIso(),
  };
}

export async function importKaskelasBackup(payload: Record<string, unknown>, actor_id: string) {
  const required = ["students", "transactions", "wallets", "withdrawHistory", "settings"];
  if (!required.every((k) => Object.prototype.hasOwnProperty.call(payload, k))) {
    throw new ValidationError("Format backup tidak valid");
  }
  const students = Array.isArray(payload.students) ? (payload.students as KaskelasStudent[]) : [];
  const payments = Array.isArray(payload.transactions) ? (payload.transactions as KasPayment[]) : [];
  const withdrawals = Array.isArray(payload.withdrawHistory) ? (payload.withdrawHistory as KaskelasWithdrawal[]) : [];
  const settingsInput = (payload.settings as Partial<KaskelasSettings>) || {};
  const mergedSettings: KaskelasSettings = { ...defaultSettings(), ...settingsInput };
  const error = validateKaskelasSettings(mergedSettings);
  if (error) throw new ValidationError(error);
  const dompet = Math.max(0, toNumberOrZero((payload.wallets as { dompet?: number })?.dompet));

  const db = getDb();
  await clearCollections([COL.students, COL.payments, COL.withdrawals, COL.settings, COL.wallet]);
  await bulkSet(COL.students, students.map((s) => ({ id: String(s.id || uid("STD")), nama: String(s.nama ?? ""), nis: String(s.nis ?? ""), aktif: s.aktif !== false, tanggal_daftar: String(s.tanggal_daftar ?? todayWibISO()), ...(s.user_id ? { user_id: String(s.user_id) } : {}) })));
  await bulkSet(COL.payments, payments.map((p) => ({ ...p, id: String(p.id || uid("KAS")) })));
  await bulkSet(COL.withdrawals, withdrawals.map((w) => ({ ...w, id: String(w.id || uid("WD")) })));
  await db.collection(COL.settings).doc("app").set(mergedSettings);
  await db.collection(COL.wallet).doc("app").set({ dompet, updated_at: nowIso() });
  await db.collection("settings").doc("app").set({ nominal_default: mergedSettings.kas_per_hari }, { merge: true });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.import", "Settings", `${students.length}|${payments.length}|${withdrawals.length}`);
}

export async function resetKaskelasData(actor_id: string) {
  await clearCollections([COL.students, COL.payments, COL.withdrawals, COL.settings, COL.wallet]);
  const db = getDb();
  const def = defaultSettings();
  await db.collection(COL.settings).doc("app").set(def);
  await db.collection(COL.wallet).doc("app").set({ dompet: 0, updated_at: nowIso() });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.reset", "Settings", "reset");
}

async function clearCollections(names: string[]) {
  const db = getDb();
  for (const name of names) {
    const snap = await db.collection(name).get();
    for (let i = 0; i < snap.docs.length; i += 400) {
      const batch = db.batch();
      snap.docs.slice(i, i + 400).forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }
}

async function bulkSet(name: string, rows: Array<{ id: string }>) {
  const db = getDb();
  for (let i = 0; i < rows.length; i += 400) {
    const batch = db.batch();
    rows.slice(i, i + 400).forEach((row) => {
      const { id, ...rest } = row;
      batch.set(db.collection(name).doc(id), rest);
    });
    await batch.commit();
  }
}

export type { KaskelasSnapshot, RecapItem, KaskelasSettings, KaskelasStudent, KasPayment, KaskelasWithdrawal };
