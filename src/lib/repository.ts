import { getDb } from "@/lib/firestore";
import { billsCol, txCol } from "@/lib/firestore-paths";
import { getPeriodeKodeIni } from "@/lib/period";
import type {
  DashboardData,
  SheetAudit,
  SheetBill,
  SheetPublicSettings,
  SheetSettings,
  SheetSummary,
  SheetTransaction,
  SheetUser,
} from "@/lib/sheets-contract";

import { v4 as uuidv4 } from "uuid";
import { cached, invalidateKey } from "@/lib/ttl-cache";
import { toNumberOrZero } from "@/lib/format";
import { ValidationError } from "@/lib/errors";
import { recordQrisApprovalPayment, revertQrisApprovalPayment } from "@/lib/kaskelas-repository";

// Billing otomatis on-demand (tanpa cron/generate/lazy job).
// Periode aktif dihitung dari setting + tanggal hari ini (Asia/Jakarta).


const COL = {
  users: "users",
  settings: "settings",
  audit: "audit",
} as const;

const DEFAULT_SETTINGS: SheetSettings = {
  periode_tagihan: "bulanan",
  nominal_default: 2000,
  qris_static: "",
  wa_aktif: "",
  periode_aktif: "",
  wa_numbers_json: "[]",
  start_date: "",
  end_date: "",
  tahun_ajar: "",
  mode_periode: "harian",
};

const nowIso = () => new Date().toISOString();
const normalizeEmail = (email: string) => String(email || "").trim().toLowerCase();


export function mapUserStatus(v: unknown): "pending" | "aktif" | "ditolak" {
  const s = String(v || "");
  if (s === "aktif") return "aktif";
  if (s === "ditolak") return "ditolak";
  return "pending";
}

export function mapBillStatus(v: unknown): "belum_bayar" | "menunggu_verifikasi" | "lunas" | "ditolak" {
  const s = String(v || "");
  if (s === "belum_bayar") return "belum_bayar";
  if (s === "menunggu_verifikasi") return "menunggu_verifikasi";
  if (s === "lunas") return "lunas";
  return "ditolak";
}

function uid(prefix: string) {
  return `${prefix}_${uuidv4().slice(0, 8)}`;
}

function mapUserDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): SheetUser {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  return {
    id: String(doc.id),
    nim: String(x.nim ?? ""),
    nama: String(x.nama ?? ""),
    email: String(x.email ?? ""),
    pin_hash: String(x.pin_hash ?? ""),
    salt: String(x.salt ?? ""),
    password_hash: String(x.password_hash ?? ""),
    role: String(x.role) === "admin" ? "admin" : "anggota",
    status: mapUserStatus(x.status),
    nomor_wa: String(x.nomor_wa ?? ""),
    nominal_override: toNumberOrZero(x.nominal_override),
    created_at: String(x.created_at ?? ""),
    must_change_password: x.must_change_password === true,
  };
}

function mapBillDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): SheetBill {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  return {
    id: String(doc.id),
    user_id: String(x.user_id ?? ""),
    periode: String(x.periode ?? ""),
    nominal: toNumberOrZero(x.nominal),
    status: mapBillStatus(x.status),
    kode_konfirmasi: String(x.kode_konfirmasi ?? ""),
    waktu_klaim: String(x.waktu_klaim ?? ""),
    created_at: String(x.created_at ?? ""),
  };
}

function mapTxDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): SheetTransaction {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  const tx: SheetTransaction = {
    id: String(doc.id),
    tipe: String(x.tipe ?? "masuk") === "keluar" ? "keluar" : "masuk",
    kategori: String(x.kategori ?? ""),
    nominal: toNumberOrZero(x.nominal),
    tanggal_iso: String(x.tanggal_iso ?? ""),
    keterangan: String(x.keterangan ?? ""),
    created_at: String(x.created_at ?? ""),
  };
  if (x.bill_id) tx.bill_id = String(x.bill_id);
  if (x.actor_id) tx.actor_id = String(x.actor_id);
  if (x.voided_at) tx.voided_at = String(x.voided_at);
  if (x.void_reason) tx.void_reason = String(x.void_reason);
  if (x.voided_by) tx.voided_by = String(x.voided_by);
  if (x.student_id) tx.student_id = String(x.student_id);
  if (x.metode === "qris" || x.metode === "manual") tx.metode = x.metode;
  if (x.cover_dari) tx.cover_dari = String(x.cover_dari);
  if (x.cover_sampai) tx.cover_sampai = String(x.cover_sampai);
  if (x.hari_cover !== undefined) tx.hari_cover = Math.max(1, Math.round(toNumberOrZero(x.hari_cover) || 1));
  if (x.tanggal_bayar) tx.tanggal_bayar = String(x.tanggal_bayar);
  return tx;
}

function mapSettingsDoc(doc: FirebaseFirestore.DocumentSnapshot): SheetSettings {
  const x = doc.data() as FirebaseFirestore.DocumentData | undefined;
  const s = x || {};
  const modeRaw = String(s.mode_periode ?? "").toLowerCase();
  return {
    periode_tagihan: (s.periode_tagihan === "mingguan" ? "mingguan" : "bulanan"),
    nominal_default: toNumberOrZero(s.nominal_default ?? DEFAULT_SETTINGS.nominal_default),
    qris_static: String(s.qris_static ?? DEFAULT_SETTINGS.qris_static),
    wa_aktif: String(s.wa_aktif ?? DEFAULT_SETTINGS.wa_aktif),
    periode_aktif: String(s.periode_aktif ?? DEFAULT_SETTINGS.periode_aktif),
    wa_numbers_json: String(s.wa_numbers_json ?? DEFAULT_SETTINGS.wa_numbers_json),
    start_date: String(s.start_date ?? DEFAULT_SETTINGS.start_date ?? ""),
    end_date: String(s.end_date ?? DEFAULT_SETTINGS.end_date ?? ""),
    tahun_ajar: String(s.tahun_ajar ?? DEFAULT_SETTINGS.tahun_ajar ?? ""),
    mode_periode: modeRaw === "mingguan" ? "mingguan" : "harian",
  };
}

function mapAuditDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): SheetAudit {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  return {
    id: String(doc.id),
    waktu_iso: String(x.waktu_iso ?? ""),
    actor_id: String(x.actor_id ?? ""),
    action: String(x.action ?? ""),
    target: String(x.target ?? ""),
    detail: String(x.detail ?? ""),
  };
}

async function getSettings(): Promise<SheetSettings> {
  return cached("settings:app", 10_000, async () => {
    const ref = getDb().collection(COL.settings).doc("app");
    const snap = await ref.get();
    if (!snap.exists) {
      await ref.set(DEFAULT_SETTINGS);
      return DEFAULT_SETTINGS;
    }
    return mapSettingsDoc(snap);
  });
}

export function computeSummary(params: {
  users: SheetUser[];
  bills: SheetBill[];
  transactions: SheetTransaction[];
  settings: SheetSettings;
}): SheetSummary {
  let masuk = 0;
  let keluar = 0;

  for (const t of params.transactions) {
    if (t.voided_at) continue;
    if (t.tipe === "masuk") masuk += toNumberOrZero(t.nominal);
    if (t.tipe === "keluar") keluar += toNumberOrZero(t.nominal);
  }

  const pending_verifikasi = params.bills.filter((b) => b.status === "menunggu_verifikasi").length;
  const total_anggota = params.users.filter((u) => u.role === "anggota" && u.status === "aktif").length;

  return {
    saldo: masuk - keluar,
    total_masuk: masuk,
    total_keluar: keluar,
    periode_aktif: params.settings.periode_aktif,
    pending_verifikasi,
    total_anggota,
  };
}

export const repository = {
  // ---------- USERS ----------
  async users_getByEmail(email: string): Promise<SheetUser | null> {
    const e = normalizeEmail(email);
    const snap = await getDb().collection(COL.users).where("email", "==", e).limit(1).get();
    if (snap.empty) return null;
    return mapUserDoc(snap.docs[0]);
  },

  async users_getByNim(nim: string): Promise<SheetUser | null> {
    const n = String(nim || "").trim();
    const snap = await getDb().collection(COL.users).where("nim", "==", n).limit(1).get();
    if (snap.empty) return null;
    return mapUserDoc(snap.docs[0]);
  },

  async users_getById(id: string): Promise<SheetUser | null> {
    const snap = await getDb().collection(COL.users).doc(id).get();
    if (!snap.exists) return null;
    return mapUserDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async users_list(): Promise<SheetUser[]> {
    const snap = await getDb().collection(COL.users).orderBy("created_at", "desc").limit(1000).get();
    return snap.docs.map(mapUserDoc);
  },

  async users_setNominal(id: string, nominal_override: number | null, actor_id: string): Promise<SheetUser> {
    const nominal = nominal_override === null ? 0 : Number(nominal_override);
    if (!Number.isFinite(nominal) || nominal < 0) throw new ValidationError("Nominal override tidak valid");

    await getDb().collection(COL.users).doc(id).update({ nominal_override: nominal, updated_at: nowIso() });

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || "admin",
      action: "users.setNominal",
      target: id,
      detail: `nominal_override:${nominal}`,
    });

    const snap = await getDb().collection(COL.users).doc(id).get();
    if (!snap.exists) throw new ValidationError("Data user tidak ditemukan");
    return mapUserDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async users_resetPassword(id: string, password_hash: string, salt: string, actor_id: string): Promise<SheetUser> {
    // Catatan keamanan (S8 session stateless): reset tidak meng-invalidasi sesi
    // HMAC yang sudah terbit. User yang masih login aktif bisa tetap jalan sampai
    // exp token; cocok untuk "lupa password", BUKAN respons insiden akun diambil alih.
    const ref = getDb().collection(COL.users).doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new ValidationError("Data user tidak ditemukan");
    await ref.update({
      password_hash,
      salt,
      must_change_password: true,
      updated_at: nowIso(),
    });

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || "admin",
      action: "users.resetPassword",
      target: id,
      detail: "must_change_password=true", // jangan simpan password/plaintext
    });

    const snap2 = await ref.get();
    return mapUserDoc(snap2 as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async users_setPassword(id: string, password_hash: string, salt: string, actor_id: string): Promise<SheetUser> {
    const ref = getDb().collection(COL.users).doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new ValidationError("Data user tidak ditemukan");
    await ref.update({
      password_hash,
      salt,
      must_change_password: false,
      updated_at: nowIso(),
    });

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || String(id),
      action: "users.changePassword",
      target: id,
      detail: "must_change_password=false",
    });

    const snap2 = await ref.get();
    return mapUserDoc(snap2 as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  // ---------- BILLS ----------
  async bills_getByUser(userId: string): Promise<SheetBill[]> {
    // Pastikan bill periode aktif ada (otomatis, tanpa generate/cron/job).
    await this.bills_getOrCreateCurrentForUser(String(userId));
    const snap = await billsCol().where("user_id", "==", String(userId)).get();
    return snap.docs.map(mapBillDoc);
  },

  async bills_getActive(userId: string): Promise<SheetBill | null> {
    const ensured = await this.bills_getOrCreateCurrentForUser(String(userId));
    if (ensured) return ensured;
    const bills = await this.bills_getByUser(String(userId));
    if (!bills.length) return null;
    return bills.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] ?? null;
  },

  async bills_list(): Promise<SheetBill[]> {
    const snap = await billsCol().orderBy("created_at", "desc").limit(1000).get();
    return snap.docs.map(mapBillDoc);
  },

  async bills_syncUnpaidActiveNominal(nominalDefault: number): Promise<number> {
    const settings = await getSettings();
    const periode = String(settings.periode_aktif || getPeriodeKodeIni(settings.periode_tagihan, new Date()) || "");
    if (!periode) return 0;
    const snap = await billsCol().where("periode", "==", periode).where("status", "==", "belum_bayar").get();
    if (snap.empty) return 0;
    const userIds = Array.from(new Set(snap.docs.map((d) => String((d.data() as FirebaseFirestore.DocumentData).user_id ?? "")))).filter(Boolean);
    const userMap = new Map<string, number>();
    await Promise.all(userIds.map(async (uid) => {
      const u = await getDb().collection(COL.users).doc(uid).get();
      if (!u.exists) return;
      const data = u.data() as FirebaseFirestore.DocumentData;
      userMap.set(uid, toNumberOrZero(data.nominal_override));
    }));
    let updated = 0;
    const db = getDb();
    const batch = db.batch();
    for (const doc of snap.docs) {
      const x = doc.data() as FirebaseFirestore.DocumentData;
      const uid = String(x.user_id ?? "");
      const override = userMap.get(uid) ?? 0;
      const targetNominal = override > 0 ? override : toNumberOrZero(nominalDefault);
      if (toNumberOrZero(x.nominal) === targetNominal) continue;
      batch.update(doc.ref, { nominal: targetNominal, updated_at: nowIso() });
      updated++;
    }
    if (updated > 0) await batch.commit();
    return updated;
  },

  async bills_getPublicInvoice(billId: string): Promise<{ bill: SheetBill; nama: string; nim: string } | null> {
    const snap = await billsCol().doc(String(billId)).get();
    if (!snap.exists) return null;
    const bill = mapBillDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
    const userSnap = await getDb().collection(COL.users).doc(String(bill.user_id)).get();
    const user = userSnap.exists ? (userSnap.data() as FirebaseFirestore.DocumentData) : null;
    return {
      bill,
      nama: String(user?.nama ?? ""),
      nim: String(user?.nim ?? ""),
    };
  },

  async bills_create(p: { userId: string; periode: string; nominal?: number; actor_id?: string }): Promise<SheetBill> {
    if (!p.userId || !p.periode) throw new ValidationError("userId dan periode wajib diisi");

    const existing = await billsCol()
      .where("user_id", "==", String(p.userId))
      .where("periode", "==", String(p.periode))
      .limit(1)
      .get();

    if (!existing.empty) throw new ValidationError(`Tagihan periode ${p.periode} sudah ada untuk user ini`);

    const settings = await getSettings();
    const user = await this.users_getById(p.userId);
    if (!user) throw new ValidationError("User tidak ditemukan");

    const nominal = toNumberOrZero(p.nominal ?? user.nominal_override ?? settings.nominal_default);
    const id = uid("b");

    const bill: SheetBill = {
      id,
      user_id: String(p.userId),
      periode: String(p.periode),
      nominal,
      status: "belum_bayar",
      kode_konfirmasi: "",
      waktu_klaim: "",
      created_at: nowIso(),
    };

    await billsCol().doc(id).set(bill);

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: p.actor_id || "system",
      action: "bills.create",
      target: id,
      detail: `periode:${bill.periode}|nominal:${bill.nominal}|user:${bill.user_id}`,
    });

    return bill;
  },

  async bills_claim(billId: string, kode_konfirmasi: string, actor_id: string, waktu_klaim: string): Promise<SheetBill> {
    const ref = billsCol().doc(billId);
    const snap = await ref.get();
    if (!snap.exists) throw new ValidationError("Tagihan tidak ditemukan");
    const bill = mapBillDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);

    if (bill.status !== "belum_bayar" && bill.status !== "ditolak") {
      throw new ValidationError("Tagihan tidak bisa diklaim dari status " + bill.status);
    }

    await ref.update({
      status: "menunggu_verifikasi",
      kode_konfirmasi: String(kode_konfirmasi || ""),
      waktu_klaim: String(waktu_klaim || nowIso()),
      updated_at: nowIso(),
    });

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || bill.user_id,
      action: "bills.claim",
      target: billId,
      detail: `periode:${bill.periode}|nominal:${bill.nominal}|kode:${String(kode_konfirmasi)}`,
    });

    const snap2 = await ref.get();
    if (!snap2.exists) throw new ValidationError("Tagihan tidak ditemukan");
    return mapBillDoc(snap2 as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async bills_verify(billId: string, action: "approve" | "reject", actor_id: string): Promise<SheetBill> {
    const ref = billsCol().doc(billId);
    const snap = await ref.get();
    if (!snap.exists) throw new ValidationError("Tagihan tidak ditemukan");
    const bill = mapBillDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);

    if (bill.status !== "menunggu_verifikasi") throw new ValidationError("Tagihan tidak menunggu verifikasi");

    if (action === "approve") {
      await ref.update({ status: "lunas", updated_at: nowIso() });

      // Satu transaksi masuk (dengan coverage KasKelas) sebagai source of truth.
      await recordQrisApprovalPayment({ id: bill.id, user_id: bill.user_id, nominal: bill.nominal }, actor_id);

      await getDb().collection(COL.audit).add({
        id: uid("a"),
        waktu_iso: nowIso(),
        actor_id: actor_id || "admin",
        action: "bills.verify",
        target: billId,
        detail: `approve|periode:${bill.periode}|nominal:${bill.nominal}|user:${bill.user_id}`,
      });
    } else {
      await ref.update({
        status: "belum_bayar",
        kode_konfirmasi: "",
        waktu_klaim: "",
        updated_at: nowIso(),
      });

      await getDb().collection(COL.audit).add({
        id: uid("a"),
        waktu_iso: nowIso(),
        actor_id: actor_id || "admin",
        action: "bills.verify",
        target: billId,
        detail: `reject|periode:${bill.periode}|nominal:${bill.nominal}|user:${bill.user_id}`,
      });
    }

    const snap2 = await ref.get();
    if (!snap2.exists) throw new ValidationError("Tagihan tidak ditemukan");
    return mapBillDoc(snap2 as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async bills_getOrCreateCurrentForUser(userId: string): Promise<SheetBill | null> {
    const settings = await getSettings();
    const periode = getPeriodeKodeIni(settings.periode_tagihan, new Date());
    if (!periode) return null;

    // Sinkronkan periode_aktif ke periode berjalan (tanpa job).
    if (settings.periode_aktif !== periode) {
      await getDb().collection(COL.settings).doc("app").set({ periode_aktif: periode, updated_at: nowIso() }, { merge: true });
      invalidateKey("settings:app");
    }

    const existing = await billsCol()
      .where("user_id", "==", String(userId))
      .where("periode", "==", periode)
      .limit(1).get();
    if (!existing.empty) {
      const bill = mapBillDoc(existing.docs[0]);
      if (bill.status === "belum_bayar") {
        const userSnap = await getDb().collection(COL.users).doc(String(userId)).get();
        const user = userSnap.exists ? mapUserDoc(userSnap as unknown as FirebaseFirestore.QueryDocumentSnapshot) : null;
        const override = toNumberOrZero(user?.nominal_override);
        const targetNominal = override > 0 ? override : toNumberOrZero(settings.nominal_default);
        if (targetNominal > 0 && toNumberOrZero(bill.nominal) !== targetNominal) {
          await billsCol().doc(bill.id).update({ nominal: targetNominal, updated_at: nowIso() });
          bill.nominal = targetNominal;
        }
      }
      return bill;
    }

    const userSnap = await getDb().collection(COL.users).doc(String(userId)).get();
    if (!userSnap.exists) return null;
    const user = mapUserDoc(userSnap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
    if (user.role !== "anggota" || user.status !== "aktif") return null;

    const id = uid("b");
    const bill: SheetBill = {
      id,
      user_id: String(user.id),
      periode,
      nominal: toNumberOrZero(user.nominal_override || settings.nominal_default),
      status: "belum_bayar",
      kode_konfirmasi: "",
      waktu_klaim: "",
      created_at: nowIso(),
    };
    await billsCol().doc(id).set(bill);
    return bill;
  },

  // ---------- TRANSACTIONS ----------
  async transactions_list(params: { tipe?: string; q?: string }): Promise<SheetTransaction[]> {
    let query: FirebaseFirestore.Query = txCol();
    if (params.tipe && params.tipe !== "semua") {
      query = query.where("tipe", "==", params.tipe);
    }
    const snap = await query.orderBy("tanggal_iso", "desc").limit(500).get();
    let txs = snap.docs.map(mapTxDoc).filter((t) => !t.voided_at);

    const q = String(params.q || "").toLowerCase();
    if (q) {
      txs = txs.filter((t) => `${t.keterangan} ${t.kategori}`.toLowerCase().includes(q));
    }

    txs.sort((a, b) => String(b.tanggal_iso).localeCompare(String(a.tanggal_iso)));
    return txs;
  },

  async transactions_create(p: {
    tipe: "masuk" | "keluar";
    kategori: string;
    nominal: number;
    tanggal_iso: string;
    keterangan: string;
    actor_id: string;
  }): Promise<SheetTransaction> {
    const id = uid("t");

    const tx: SheetTransaction = {
      id,
      tipe: p.tipe,
      kategori: String(p.kategori || ""),
      nominal: toNumberOrZero(p.nominal),
      tanggal_iso: String(p.tanggal_iso || nowIso()),
      keterangan: String(p.keterangan || ""),
      created_at: nowIso(),
    };

    await txCol().doc(id).set({
      ...tx,
      actor_id: p.actor_id,
    });

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: p.actor_id || "admin",
      action: "transactions.create",
      target: id,
      detail: `${tx.tipe}|${tx.kategori}|${tx.nominal}`,
    });

    return tx;
  },

  async transactions_remove(id: string, actor_id: string): Promise<{ id: string }> {
    const ref = txCol().doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new ValidationError("Transaksi tidak ditemukan");
    const tx = mapTxDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
    const detail = `${tx.tipe}|${tx.kategori}|${tx.nominal}|bill:${tx.bill_id ?? "-"}`;

    if (tx.bill_id) {
      const billSnap = await billsCol().doc(tx.bill_id).get();
      const billStatus = billSnap.exists
        ? String((billSnap.data() as FirebaseFirestore.DocumentData).status ?? "")
        : "";
      if (billStatus === "lunas") {
        throw new ValidationError("Transaksi iuran lunas tidak bisa dihapus; gunakan pembatalan (void)");
      }
      // orphan / bill belum lunas: hapus tetap diizinkan, audit tetap informatif.
    }

    await ref.delete();

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || "admin",
      action: "transactions.remove",
      target: String(id),
      detail,
    });

    return { id };
  },

  async transactions_void(id: string, reason: string, actor_id: string): Promise<{ id: string; bill_reverted: boolean }> {
    const why = String(reason || "").trim();
    if (!why) throw new ValidationError("Alasan pembatalan wajib diisi");

    const ref = txCol().doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new ValidationError("Transaksi tidak ditemukan");
    const tx = mapTxDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
    if (!tx.bill_id) throw new ValidationError("Hanya transaksi iuran terverifikasi yang bisa dibatalkan (void)");
    if (tx.voided_at) throw new ValidationError("Transaksi sudah dibatalkan");

    const billRef = billsCol().doc(tx.bill_id);
    const billSnap = await billRef.get();
    const billStatus = billSnap.exists
      ? String((billSnap.data() as FirebaseFirestore.DocumentData).status ?? "")
      : "";
    let billReverted = false;
    if (billStatus === "lunas") {
      await billRef.update({
        status: "belum_bayar",
        kode_konfirmasi: "",
        waktu_klaim: "",
        updated_at: nowIso(),
      });
      billReverted = true;
      await revertQrisApprovalPayment(String(tx.bill_id), actor_id);
    }

    await ref.update({
      voided_at: nowIso(),
      void_reason: why,
      voided_by: actor_id || "admin",
    });

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || "admin",
      action: "transactions.void",
      target: String(id),
      detail: `bill:${tx.bill_id}|nominal:${tx.nominal}|bill_status:${billStatus || "-"}|reverted:${billReverted}|reason:${why}`,
    });

    return { id: String(id), bill_reverted: billReverted };
  },

  // ---------- SETTINGS ----------
  async settings_getAdmin(): Promise<SheetSettings> {
    const admin = await getSettings();
    // periode_aktif dihitung ulang (WIB) agar konsisten dengan settings_getPublic
    // dan tidak bergantung pada field yang mungkin basi di Firestore.
    const periodeAktif = getPeriodeKodeIni(admin.periode_tagihan, new Date()) || admin.periode_aktif;
    return { ...admin, periode_aktif: periodeAktif };
  },

  async settings_getPublic(): Promise<SheetPublicSettings> {
    const admin = await getSettings();
    // periode_aktif selalu dihitung ulang (WIB) agar tidak bergantung pada
    // field yang mungkin kosong / basi di Firestore.
    const periodeAktif = getPeriodeKodeIni(admin.periode_tagihan, new Date()) || admin.periode_aktif;
    return {
      periode_tagihan: admin.periode_tagihan,
      nominal_default: admin.nominal_default,
      wa_aktif: admin.wa_aktif,
      periode_aktif: periodeAktif,
      wa_numbers_json: admin.wa_numbers_json,
      start_date: admin.start_date,
      end_date: admin.end_date,
      tahun_ajar: admin.tahun_ajar,
      mode_periode: admin.mode_periode,
    };
  },

  async settings_update(patch: Partial<SheetSettings>, actor_id: string): Promise<SheetSettings> {
    await getDb().collection(COL.settings).doc("app").set(patch, { merge: true });
    invalidateKey("settings:app");

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || "admin",
      action: "settings.update",
      target: "Settings",
      detail: Object.keys(patch || {}).join(","),
    });

    // Sinkronkan periode_aktif ke periode berjalan (otomatis, tanpa job).
    const next = await getSettings();
    const periode = getPeriodeKodeIni(next.periode_tagihan, new Date());
    if (periode && next.periode_aktif !== periode) {
      await getDb().collection(COL.settings).doc("app").set({ periode_aktif: periode, updated_at: nowIso() }, { merge: true });
      invalidateKey("settings:app");
    }

    if (patch.nominal_default !== undefined) {
      await this.bills_syncUnpaidActiveNominal(toNumberOrZero(patch.nominal_default));
    }

    return getSettings();
  },

  // ---------- AUDIT ----------
  async audit_list(limit = 200): Promise<SheetAudit[]> {
    const snap = await getDb().collection(COL.audit).orderBy("waktu_iso", "desc").limit(limit).get();
    return snap.docs.map(mapAuditDoc);
  },

  // ---------- AUTO BILLING ----------

  // ---------- SUMMARY & DASHBOARD ----------
  async summary_get(): Promise<SheetSummary> {
    const [usersSnap, billsSnap, txSnap, settings] = await Promise.all([
      getDb().collection(COL.users).get(),
      billsCol().get(),
      txCol().get(),
      getSettings(),
    ]);

    const users = usersSnap.docs.map(mapUserDoc);
    const bills = billsSnap.docs.map(mapBillDoc);
    const txs = txSnap.docs.map(mapTxDoc).filter((t) => !t.voided_at);

    // Sinkronkan periode_aktif ke periode berjalan (otomatis, tanpa job).
    const periode = getPeriodeKodeIni(settings.periode_tagihan, new Date());
    if (periode && settings.periode_aktif !== periode) {
      await getDb().collection(COL.settings).doc("app").set({ periode_aktif: periode, updated_at: nowIso() }, { merge: true });
      invalidateKey("settings:app");
      settings.periode_aktif = periode;
    }

    return computeSummary({ users, bills, transactions: txs, settings });
  },

  async dashboard_get(userId?: string): Promise<DashboardData> {
    if (userId) {
      await this.bills_getOrCreateCurrentForUser(String(userId));
    }

    if (userId) {
      const [settingsPublic, summary, billsSnap, txSnap] = await Promise.all([
        this.settings_getPublic(),
        this.summary_get(),
        billsCol().where("user_id", "==", String(userId)).get(),
        txCol().orderBy("tanggal_iso", "desc").limit(50).get(),
      ]);
      return {
        summary,
        bills: billsSnap.docs.map(mapBillDoc),
        settingsPublic,
        recentTransactions: txSnap.docs.map(mapTxDoc).filter((t) => !t.voided_at),
      };
    }

    const [summary, txSnap, pendingSnap] = await Promise.all([
      this.summary_get(),
      txCol().orderBy("tanggal_iso", "desc").limit(50).get(),
      billsCol().where("status", "==", "menunggu_verifikasi").get(),
    ]);

    return {
      summary,
      recentTransactions: txSnap.docs.map(mapTxDoc).filter((t) => !t.voided_at),
      pendingBillsCount: pendingSnap.docs.length,
    };
  },
};
