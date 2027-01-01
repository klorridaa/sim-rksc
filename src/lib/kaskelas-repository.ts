// Server-only. Source of truth tunggal: users, settings/app, wallet_balance/app, transactions, bills, audit.
import { getDb } from "@/lib/firestore";
import { txCol, walletDoc } from "@/lib/firestore-paths";
import { repository } from "@/lib/repository";
import { ValidationError } from "@/lib/errors";
import { cached, invalidatePrefix, invalidateKey } from "@/lib/ttl-cache";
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
  normalizeHariKas,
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
  users: "users",
  settings: "settings",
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

function mapStudentDoc(doc: FirebaseFirestore.DocumentSnapshot): KaskelasStudent {
  const x = (doc.data() ?? {}) as FirebaseFirestore.DocumentData;
  const status = String(x.status ?? "aktif");
  return {
    id: String(doc.id),
    nama: String(x.nama ?? x.email ?? "Anggota"),
    nis: String(x.nim ?? x.nis ?? ""),
    aktif: status !== "ditolak" && status !== "nonaktif",
    tanggal_daftar: String(x.tanggal_daftar ?? x.created_at ?? ""),
    user_id: String(doc.id),
  };
}

function mapPaymentDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): KasPayment | null {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  if (x.voided_at) return null;
  if (String(x.tipe ?? "") !== "masuk") return null;
  const student_id = String(x.student_id ?? "");
  const cover_dari = String(x.cover_dari ?? "");
  const cover_sampai = String(x.cover_sampai ?? "");
  const hari_cover = Math.round(toNumberOrZero(x.hari_cover));
  // Hanya transaksi kas dengan metadata coverage yang dipakai coverage/lunas.
  if (!student_id || !cover_dari || !cover_sampai || hari_cover <= 0) return null;
  return {
    id: String(doc.id),
    student_id,
    tanggal_bayar: String(x.tanggal_bayar ?? isoDateOnly(String(x.tanggal_iso ?? x.created_at ?? ""))),
    jumlah: toNumberOrZero(x.nominal ?? x.jumlah),
    metode: x.metode === "qris" ? "qris" : "manual",
    cover_dari,
    cover_sampai,
    hari_cover: Math.max(1, hari_cover),
    ...(x.bill_id ? { bill_id: String(x.bill_id) } : {}),
    created_at: String(x.created_at ?? ""),
  };
}

function mapWithdrawalDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): KaskelasWithdrawal | null {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  if (x.voided_at) return null;
  if (String(x.tipe ?? "") !== "keluar") return null;
  return {
    id: String(doc.id),
    tanggal: String(x.tanggal_bayar ?? isoDateOnly(String(x.tanggal_iso ?? x.created_at ?? ""))),
    jumlah: toNumberOrZero(x.nominal ?? x.jumlah),
    alasan: String(x.keterangan ?? x.alasan ?? x.kategori ?? "Pengeluaran"),
    dibuat_oleh: String(x.dibuat_oleh ?? x.actor_id ?? "admin"),
    ...(x.actor_id ? { actor_id: String(x.actor_id) } : {}),
    created_at: String(x.created_at ?? ""),
  };
}

function isoDateOnly(value: string): string {
  const s = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return todayWibISO();
  return new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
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
    const x = (snap.exists ? (snap.data() as FirebaseFirestore.DocumentData) : {}) as FirebaseFirestore.DocumentData;
    const nominal = toNumberOrZero(x.nominal_default ?? x.kas_per_hari);
    const modeRaw = String(x.mode_periode ?? (x.periode_tagihan === "mingguan" ? "mingguan" : "harian")).toLowerCase();
    const mode_periode: "harian" | "mingguan" = modeRaw === "mingguan" ? "mingguan" : "harian";
    const hari_kas = normalizeHariKas(x.hari_kas ?? def.hari_kas);
    const clean: KaskelasSettings = {
      kas_per_hari: nominal > 0 ? nominal : (toNumberOrZero(x.kas_per_hari) || 1000),
      start_date: String(x.start_date || def.start_date),
      end_date: String(x.end_date || def.end_date),
      tahun_ajar: String(x.tahun_ajar || def.tahun_ajar),
      mode_periode,
      hari_kas,
    };
    // Tulis balik field kalender jika belum ada (migrasi ringan, idempotent).
    if (!snap.exists || !x.start_date || !x.end_date || !x.tahun_ajar || !Array.isArray(x.hari_kas)) {
      await ref.set({
        nominal_default: clean.kas_per_hari,
        start_date: clean.start_date,
        end_date: clean.end_date,
        tahun_ajar: clean.tahun_ajar,
        mode_periode: clean.mode_periode,
        hari_kas: clean.hari_kas,
      }, { merge: true });
    }
    return clean;
  });
}

export async function listKaskelasStudents(): Promise<KaskelasStudent[]> {
  return cached("kaskelas:students", 10_000, async () => {
    const snap = await getDb().collection(COL.users).where("role", "==", "anggota").get();
    return snap.docs
      .map(mapStudentDoc)
      .filter((s) => s.aktif)
      .sort((a, b) => a.nama.localeCompare(b.nama, "id"));
  });
}

export async function listKasPayments(): Promise<KasPayment[]> {
  const snap = await txCol().where("tipe", "==", "masuk").get();
  return snap.docs
    .map(mapPaymentDoc)
    .filter((p): p is KasPayment => !!p && p.jumlah > 0)
    .sort((a, b) => String(b.tanggal_bayar).localeCompare(String(a.tanggal_bayar)));
}

export async function listKaskelasWithdrawals(): Promise<KaskelasWithdrawal[]> {
  const snap = await txCol().where("tipe", "==", "keluar").get();
  return snap.docs
    .map(mapWithdrawalDoc)
    .filter((w): w is KaskelasWithdrawal => !!w && w.jumlah > 0)
    .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)));
}

export async function getDompetBalance(): Promise<number> {
  const ref = walletDoc();
  const snap = await ref.get();
  if (snap.exists) return Math.max(0, toNumberOrZero((snap.data() as FirebaseFirestore.DocumentData).dompet));
  const [payments, withdrawals] = await Promise.all([listKasPayments(), listKaskelasWithdrawals()]);
  const saldo = Math.max(0, payments.reduce((s, p) => s + p.jumlah, 0) - withdrawals.reduce((s, w) => s + w.jumlah, 0));
  await ref.set({ dompet: saldo, updated_at: nowIso() });
  return saldo;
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
    hari_kas: normalizeHariKas(next.hari_kas),
  };

  const mainPatch: Record<string, unknown> = {
    nominal_default: clean.kas_per_hari,
    start_date: clean.start_date,
    end_date: clean.end_date,
    tahun_ajar: clean.tahun_ajar,
    mode_periode: clean.mode_periode,
    hari_kas: clean.hari_kas,
  };
  // Jangan overwrite mode billing utama kecuali eksplisit dikirim.
  if (patch.mode_periode) mainPatch.periode_tagihan = mode_periode;
  await getDb().collection(COL.settings).doc("app").set(mainPatch, { merge: true });
  invalidateKaskelasCache();
  invalidateKey("settings:app");
  await repository.bills_syncUnpaidActiveNominal(clean.kas_per_hari);
  await audit(actor_id, "kaskelas.settings.update", "Settings", JSON.stringify(clean));
  return clean;
}

async function findUserStudentByIdOrNis(rawId: string): Promise<FirebaseFirestore.DocumentSnapshot | null> {
  const db = getDb();
  const id = String(rawId || "").trim();
  if (!id) return null;
  const byId = await db.collection(COL.users).doc(id).get();
  if (byId.exists) return byId;
  // kompat: id lama "u_<uid>"
  if (id.startsWith("u_")) {
    const byPref = await db.collection(COL.users).doc(id.slice(2)).get();
    if (byPref.exists) return byPref;
  }
  const byNim = await db.collection(COL.users).where("nim", "==", id).limit(1).get();
  if (!byNim.empty) return byNim.docs[0];
  return null;
}

export async function createKaskelasStudent(p: { nama: string; nis: string; aktif?: boolean }, actor_id: string): Promise<KaskelasStudent> {
  const nama = String(p.nama || "").trim();
  const nis = String(p.nis || "").trim();
  if (!nama || !nis) throw new ValidationError("Nama dan No Absen wajib diisi");
  const db = getDb();
  const existing = await db.collection(COL.users).where("nim", "==", nis).limit(1).get();
  if (!existing.empty) {
    const ref = existing.docs[0].ref;
    await ref.set({ nama, nis, nim: nis, role: "anggota", status: p.aktif === false ? "ditolak" : "aktif", tanggal_daftar: (existing.docs[0].data() as FirebaseFirestore.DocumentData).tanggal_daftar ?? todayWibISO() }, { merge: true });
    invalidateKaskelasCache();
    const snap = await ref.get();
    await audit(actor_id, "kaskelas.students.upsert", snap.id, `${nama}|${nis}`);
    return mapStudentDoc(snap);
  }
  const ref = db.collection(COL.users).doc();
  await ref.set({
    id: ref.id,
    nama,
    nis,
    nim: nis,
    email: "",
    role: "anggota",
    status: p.aktif === false ? "ditolak" : "aktif",
    nomor_wa: "",
    nominal_override: 0,
    created_at: nowIso(),
    tanggal_daftar: todayWibISO(),
  });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.students.create", ref.id, `${nama}|${nis}`);
  const snap = await ref.get();
  return mapStudentDoc(snap);
}

export async function updateKaskelasStudent(
  id: string,
  patch: { nama?: string; nis?: string; aktif?: boolean },
  actor_id: string
): Promise<KaskelasStudent> {
  const snap = await findUserStudentByIdOrNis(id);
  if (!snap || !snap.exists) throw new ValidationError("Siswa tidak ditemukan");
  const clean: Record<string, unknown> = {};
  if (patch.nama !== undefined) {
    if (!String(patch.nama).trim()) throw new ValidationError("Nama wajib diisi");
    clean.nama = String(patch.nama).trim();
  }
  if (patch.nis !== undefined) {
    if (!String(patch.nis).trim()) throw new ValidationError("No Absen wajib diisi");
    clean.nis = String(patch.nis).trim();
    clean.nim = String(patch.nis).trim();
  }
  if (patch.aktif !== undefined) clean.status = patch.aktif === true ? "aktif" : "ditolak";
  await snap.ref.set(clean, { merge: true });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.students.update", snap.id, JSON.stringify(clean));
  const updated = await snap.ref.get();
  return mapStudentDoc(updated);
}

export async function deleteKaskelasStudent(id: string, actor_id: string): Promise<{ id: string }> {
  const snap = await findUserStudentByIdOrNis(id);
  if (!snap || !snap.exists) throw new ValidationError("Siswa tidak ditemukan");
  // Soft-delete: nonaktifkan agar histori transaksi tetap valid.
  await snap.ref.set({ status: "ditolak", aktif: false, updated_at: nowIso() }, { merge: true });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.students.delete", snap.id, String(((snap.data() ?? {}) as FirebaseFirestore.DocumentData).nama ?? ""));
  return { id: snap.id };
}

export async function recordKasPayment(p: {
  student_id: string;
  jumlah: number;
  tanggal_bayar?: string;
  hari_cover?: number;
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

  const studentSnap = await findUserStudentByIdOrNis(p.student_id);
  if (!studentSnap || !studentSnap.exists) throw new ValidationError("Siswa tidak ditemukan");
  const student = mapStudentDoc(studentSnap);
  if (!student.aktif) throw new ValidationError("Siswa nonaktif tidak bisa menerima pembayaran kas");

  const metode = p.metode === "qris" ? "qris" : "manual";
  const tanggalBayarRaw = String(p.tanggal_bayar || todayWibISO()).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalBayarRaw)) throw new ValidationError("Tanggal pembayaran tidak valid (YYYY-MM-DD)");
  const tanggalBayar = tanggalBayarRaw;
  const hariCoverRaw = p.hari_cover === undefined || p.hari_cover === null || String(p.hari_cover) === "" ? null : Math.floor(toNumberOrZero(p.hari_cover));
  if (hariCoverRaw !== null && hariCoverRaw < 1) throw new ValidationError("Durasi cover minimal 1");
  const hariCover = hariCoverRaw ?? Math.max(1, Math.floor(jumlah / minimum));
  const paymentId = uid("KAS");

  const result = await db.runTransaction(async (tx) => {
    const ownSnap = await tx.get(txCol().where("student_id", "==", student.id).where("tipe", "==", "masuk"));
    const payments = ownSnap.docs.map((d) => mapPaymentDoc(d as unknown as FirebaseFirestore.QueryDocumentSnapshot)).filter((x): x is KasPayment => !!x);
    const coverage = calculateCoverageISO({ studentId: student.id, tanggalBayar, hariCover, payments, settings });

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

    const walletRef = walletDoc();
    const walletSnap = await tx.get(walletRef);
    const current = walletSnap.exists ? toNumberOrZero((walletSnap.data() as FirebaseFirestore.DocumentData).dompet) : 0;
    tx.set(walletRef, { dompet: current + jumlah, updated_at: nowIso() }, { merge: true });
    tx.set(txCol().doc(paymentId), {
      id: paymentId,
      tipe: "masuk",
      kategori: "Kas Harian",
      nominal: jumlah,
      tanggal_iso: `${tanggalBayar}T12:00:00.000Z`,
      tanggal_bayar: tanggalBayar,
      keterangan: `Kas harian ${student.nama} (${formatShortDate(coverage.coverDari)} - ${formatShortDate(coverage.coverSampai)})`,
      student_id: student.id,
      metode,
      cover_dari: coverage.coverDari,
      cover_sampai: coverage.coverSampai,
      hari_cover: hariCover,
      ...(p.bill_id ? { bill_id: String(p.bill_id) } : {}),
      created_at: nowIso(),
      actor_id: p.actor_id || "admin",
    });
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
    const walletRef = walletDoc();
    const walletSnap = await tx.get(walletRef);
    const current = walletSnap.exists ? toNumberOrZero((walletSnap.data() as FirebaseFirestore.DocumentData).dompet) : 0;
    if (jumlah > current) throw new ValidationError("Saldo dompet tidak mencukupi");
    tx.set(walletRef, { dompet: current - jumlah, updated_at: nowIso() }, { merge: true });
    tx.set(txCol().doc(id), {
      id,
      tipe: "keluar",
      kategori: "Penarikan Dompet",
      nominal: jumlah,
      tanggal_iso: `${tanggal}T12:00:00.000Z`,
      tanggal_bayar: tanggal,
      keterangan: `${alasan} (${dibuatOleh})`,
      alasan,
      dibuat_oleh: dibuatOleh,
      created_at: nowIso(),
      actor_id: p.actor_id || "admin",
    });
  });

  invalidateKaskelasCache();
  await audit(p.actor_id, "kaskelas.withdrawals.create", id, `${jumlah}|${alasan}`);
  return entry;
}

// Dipanggil saat admin menyetujui tagihan QRIS (bills.verify approve).
export async function recordQrisApprovalPayment(bill: { id: string; user_id: string; nominal: number }, actor_id: string): Promise<void> {
  const studentSnap = await findUserStudentByIdOrNis(bill.user_id);
  if (!studentSnap || !studentSnap.exists) return;
  const student = mapStudentDoc(studentSnap);
  if (!student.aktif) return;
  // Idempotent: jika payment untuk bill ini sudah ada, skip.
  const exists = await txCol().where("bill_id", "==", String(bill.id)).limit(1).get();
  if (!exists.empty) return;
  await recordKasPayment({ student_id: student.id, jumlah: bill.nominal, metode: "qris", bill_id: bill.id, actor_id });
}

// Dipanggil saat transaksi iuran QRIS dibatalkan (void).
export async function revertQrisApprovalPayment(billId: string, actor_id: string): Promise<void> {
  const snap = await txCol().where("bill_id", "==", String(billId)).limit(1).get();
  if (snap.empty) return;
  const doc = snap.docs[0];
  const x = doc.data() as FirebaseFirestore.DocumentData;
  if (x.voided_at) return; // idempotent
  const jumlah = toNumberOrZero(x.nominal ?? x.jumlah);
  const walletRef = walletDoc();
  const walletSnap = await walletRef.get();
  const current = walletSnap.exists ? toNumberOrZero((walletSnap.data() as FirebaseFirestore.DocumentData).dompet) : 0;
  await walletRef.set({ dompet: Math.max(0, current - jumlah), updated_at: nowIso() }, { merge: true });
  // Soft-mark void; caller (transactions_void) juga bisa update reason/detail.
  await txCol().doc(String(doc.id)).set({ voided_at: nowIso(), voided_by: actor_id || "admin" }, { merge: true });
  invalidateKaskelasCache();
  await audit(actor_id, "kaskelas.kas.revert_qris", billId, String(jumlah));
}

export async function getKaskelasSnapshot(): Promise<KaskelasSnapshot> {
  return cached("kaskelas:snapshot", 10_000, async () => {
    const [settings, students, payments, withdrawals] = await Promise.all([
      getKaskelasSettings(),
      listKaskelasStudents(),
      listKasPayments(),
      listKaskelasWithdrawals(),
    ]);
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
      latestTransactions: [
        ...payments.map((p) => ({
          kind: "masuk" as const,
          id: p.id,
          tanggal: p.tanggal_bayar,
          jumlah: p.jumlah,
          student_id: p.student_id,
          metode: p.metode,
        })),
        ...withdrawals.map((w) => ({
          kind: "keluar" as const,
          id: w.id,
          tanggal: w.tanggal,
          jumlah: w.jumlah,
          alasan: w.alasan,
          dibuat_oleh: w.dibuat_oleh,
        })),
      ]
        .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)) || b.id.localeCompare(a.id))
        .slice(0, 5),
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
  // Import siswa ke users (upsert by id/nim), tidak menghapus akun lain.
  for (const s of students) {
    const id = String(s.id || "").trim();
    const nim = String(s.nis || "").trim();
    const ref = id ? db.collection(COL.users).doc(id.replace(/^u_/, "")) : db.collection(COL.users).doc();
    await ref.set({
      nama: String(s.nama ?? ""),
      nis: nim,
      nim,
      role: "anggota",
      status: s.aktif === false ? "ditolak" : "aktif",
      tanggal_daftar: String(s.tanggal_daftar ?? todayWibISO()),
      ...(s.user_id ? { user_id: String(s.user_id) } : {}),
    }, { merge: true });
  }
  // Ganti transaksi kas/withdraw yang di-import (hanya doc dengan coverage/kategori kas) — aman: hapus by id import.
  await bulkSet(txCol(), payments.map((p) => ({
    id: String(p.id || uid("KAS")),
    tipe: "masuk",
    kategori: "Kas Harian",
    nominal: toNumberOrZero(p.jumlah),
    tanggal_iso: `${String(p.tanggal_bayar || todayWibISO())}T12:00:00.000Z`,
    tanggal_bayar: String(p.tanggal_bayar || todayWibISO()),
    keterangan: `Import kas ${p.student_id}`,
    student_id: String(p.student_id ?? ""),
    metode: p.metode === "qris" ? "qris" : "manual",
    cover_dari: String(p.cover_dari ?? ""),
    cover_sampai: String(p.cover_sampai ?? ""),
    hari_cover: Math.max(1, Math.round(toNumberOrZero(p.hari_cover) || 1)),
    ...(p.bill_id ? { bill_id: String(p.bill_id) } : {}),
    created_at: String(p.created_at ?? nowIso()),
    actor_id,
  })));
  await bulkSet(txCol(), withdrawals.map((w) => ({
    id: String(w.id || uid("WD")),
    tipe: "keluar",
    kategori: "Penarikan Dompet",
    nominal: toNumberOrZero(w.jumlah),
    tanggal_iso: `${String(w.tanggal || todayWibISO())}T12:00:00.000Z`,
    tanggal_bayar: String(w.tanggal || todayWibISO()),
    keterangan: String(w.alasan ?? "Penarikan"),
    alasan: String(w.alasan ?? ""),
    dibuat_oleh: String(w.dibuat_oleh ?? "admin"),
    created_at: String(w.created_at ?? nowIso()),
    actor_id,
  })));

  await db.collection(COL.settings).doc("app").set({
    nominal_default: mergedSettings.kas_per_hari,
    start_date: mergedSettings.start_date,
    end_date: mergedSettings.end_date,
    tahun_ajar: mergedSettings.tahun_ajar,
    mode_periode: mergedSettings.mode_periode ?? "harian",
    periode_tagihan: mergedSettings.mode_periode ?? "harian",
    hari_kas: normalizeHariKas(mergedSettings.hari_kas),
  }, { merge: true });
  await walletDoc().set({ dompet, updated_at: nowIso() });
  invalidateKaskelasCache();
  invalidateKey("settings:app");
  await audit(actor_id, "kaskelas.import", "Settings", `${students.length}|${payments.length}|${withdrawals.length}`);
}

export async function resetKaskelasData(actor_id: string) {
  const db = getDb();
  // Hapus hanya transaksi kas/penarikan yang punya metadata KasKelas; jangan hapus transaksi admin lain.
  const txSnap = await txCol().get();
  const batchIds: string[] = [];
  for (const d of txSnap.docs) {
    const x = d.data() as FirebaseFirestore.DocumentData;
    const isKas = x.student_id || x.cover_dari || x.cover_sampai || String(x.kategori ?? "") === "Kas Harian" || String(x.kategori ?? "") === "Penarikan Dompet";
    if (isKas) batchIds.push(d.id);
  }
  for (let i = 0; i < batchIds.length; i += 400) {
    const batch = db.batch();
    batchIds.slice(i, i + 400).forEach((id) => batch.delete(txCol().doc(id)));
    await batch.commit();
  }
  const def = defaultSettings();
  await db.collection(COL.settings).doc("app").set({
    nominal_default: def.kas_per_hari,
    start_date: def.start_date,
    end_date: def.end_date,
    tahun_ajar: def.tahun_ajar,
    mode_periode: def.mode_periode,
    hari_kas: def.hari_kas,
  }, { merge: true });
  await walletDoc().set({ dompet: 0, updated_at: nowIso() });
  invalidateKaskelasCache();
  invalidateKey("settings:app");
  await audit(actor_id, "kaskelas.reset", "Settings", "reset");
}

async function bulkSet(col: FirebaseFirestore.CollectionReference, rows: Array<Record<string, unknown> & { id: string }>) {
  const db = getDb();
  for (let i = 0; i < rows.length; i += 400) {
    const batch = db.batch();
    rows.slice(i, i + 400).forEach((row) => {
      const { id, ...rest } = row;
      batch.set(col.doc(String(id)), rest, { merge: true });
    });
    await batch.commit();
  }
}

export type { KaskelasSnapshot, RecapItem, KaskelasSettings, KaskelasStudent, KasPayment, KaskelasWithdrawal };
