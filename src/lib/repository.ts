import { getDb } from "@/lib/firestore";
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
import { chunkArray } from "@/lib/firestore-batch";
import { cached, invalidateKey } from "@/lib/server-cache";

// Fast-path marker: periode -> timestamp terakhir bills_generate dijalankan.
// Hindari scan users+bills penuh di setiap request.
const lastEnsuredPeriod = new Map<string, number>();
const ENSURE_TTL_MS = 60_000;

export function resetEnsureMarker(): void {
  lastEnsuredPeriod.clear();
}


const COL = {
  users: "users",
  bills: "bills",
  transactions: "transactions",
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
    nominal_override: Number(x.nominal_override ?? 0) || 0,
    created_at: String(x.created_at ?? ""),
    must_change_password: x.must_change_password === true,
  };
}

function mapBillDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): SheetBill {
  const x = doc.data();
  return {
    id: String(doc.id),
    user_id: String((x as FirebaseFirestore.DocumentData).user_id ?? ""),
    periode: String((x as FirebaseFirestore.DocumentData).periode ?? ""),
    nominal: Number((x as FirebaseFirestore.DocumentData).nominal ?? 0) || 0,
    status: mapBillStatus((x as FirebaseFirestore.DocumentData).status),
    kode_konfirmasi: String((x as FirebaseFirestore.DocumentData).kode_konfirmasi ?? ""),
    waktu_klaim: String((x as FirebaseFirestore.DocumentData).waktu_klaim ?? ""),
    created_at: String((x as FirebaseFirestore.DocumentData).created_at ?? ""),
  };
}

function mapTxDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): SheetTransaction {
  const x = doc.data() as FirebaseFirestore.DocumentData;
  const tx: SheetTransaction = {
    id: String(doc.id),
    tipe: String(x.tipe ?? "masuk") === "keluar" ? "keluar" : "masuk",
    kategori: String(x.kategori ?? ""),
    nominal: Number(x.nominal ?? 0) || 0,
    tanggal_iso: String(x.tanggal_iso ?? ""),
    keterangan: String(x.keterangan ?? ""),
    created_at: String(x.created_at ?? ""),
  };
  if (x.bill_id) tx.bill_id = String(x.bill_id);
  if (x.actor_id) tx.actor_id = String(x.actor_id);
  if (x.voided_at) tx.voided_at = String(x.voided_at);
  if (x.void_reason) tx.void_reason = String(x.void_reason);
  if (x.voided_by) tx.voided_by = String(x.voided_by);
  return tx;
}

function mapSettingsDoc(doc: FirebaseFirestore.DocumentSnapshot): SheetSettings {
  const x = doc.data() as FirebaseFirestore.DocumentData | undefined;
  const s = x || {};
  return {
    periode_tagihan: (s.periode_tagihan === "mingguan" ? "mingguan" : "bulanan"),
    nominal_default: Number(s.nominal_default ?? DEFAULT_SETTINGS.nominal_default) || 0,
    qris_static: String(s.qris_static ?? DEFAULT_SETTINGS.qris_static),
    wa_aktif: String(s.wa_aktif ?? DEFAULT_SETTINGS.wa_aktif),
    periode_aktif: String(s.periode_aktif ?? DEFAULT_SETTINGS.periode_aktif),
    wa_numbers_json: String(s.wa_numbers_json ?? DEFAULT_SETTINGS.wa_numbers_json),
  };
}

function mapAuditDoc(doc: FirebaseFirestore.QueryDocumentSnapshot): SheetAudit {
  const x = doc.data();
  return {
    id: String(doc.id),
    waktu_iso: String((x as FirebaseFirestore.DocumentData).waktu_iso ?? ""),
    actor_id: String((x as FirebaseFirestore.DocumentData).actor_id ?? ""),
    action: String((x as FirebaseFirestore.DocumentData).action ?? ""),
    target: String((x as FirebaseFirestore.DocumentData).target ?? ""),
    detail: String((x as FirebaseFirestore.DocumentData).detail ?? ""),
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
    if (t.tipe === "masuk") masuk += Number(t.nominal) || 0;
    if (t.tipe === "keluar") keluar += Number(t.nominal) || 0;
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

  async users_create(p: { nama: string; email: string; password_hash: string; salt: string; role?: "admin" | "anggota"; nim?: string }): Promise<SheetUser> {
    const email = normalizeEmail(p.email);
    if (!p.nama || !email || !p.password_hash || !p.salt) throw new Error("nama, email, password_hash, salt wajib diisi");

    const existing = await getDb().collection(COL.users).where("email", "==", email).limit(1).get();
    if (!existing.empty) throw new Error("Email sudah terdaftar");

    if (p.nim) {
      const nimSnap = await getDb().collection(COL.users).where("nim", "==", String(p.nim)).limit(1).get();
      if (!nimSnap.empty) throw new Error("NIM sudah terdaftar");
    }

    const role = p.role === "admin" ? "admin" : "anggota";
    const id = uid("u");

    const doc: SheetUser = {
      id,
      nim: String(p.nim || ""),
      nama: String(p.nama),
      email,
      pin_hash: "",
      salt: String(p.salt),
      password_hash: String(p.password_hash),
      role,
      status: "pending",
      nomor_wa: "",
      nominal_override: 0,
      created_at: nowIso(),
    };

    await getDb().collection(COL.users).doc(id).set(doc);
    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: id,
      action: "users.create",
      target: id,
      detail: `Register ${email}`,
    });

    return doc;
  },

  async users_setStatus(id: string, status: SheetUser["status"], actor_id: string): Promise<SheetUser> {
    await getDb().collection(COL.users).doc(id).update({ status, updated_at: nowIso() });
    // User baru aktif → periode berikutnya perlu di-ensure ulang (buat tagihan).
    lastEnsuredPeriod.clear();

    await getDb().collection(COL.audit).add({
      id: uid("a"),
      waktu_iso: nowIso(),
      actor_id: actor_id || "admin",
      action: "users.setStatus",
      target: id,
      detail: `status:${status}`,
    });

    const snap = await getDb().collection(COL.users).doc(id).get();
    if (!snap.exists) throw new Error("Data user tidak ditemukan");
    return mapUserDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async users_setNominal(id: string, nominal_override: number | null, actor_id: string): Promise<SheetUser> {
    const nominal = nominal_override === null ? 0 : Number(nominal_override);
    if (!Number.isFinite(nominal) || nominal < 0) throw new Error("Nominal override tidak valid");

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
    if (!snap.exists) throw new Error("Data user tidak ditemukan");
    return mapUserDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async users_resetPassword(id: string, password_hash: string, salt: string, actor_id: string): Promise<SheetUser> {
    // Catatan keamanan (S8 session stateless): reset tidak meng-invalidasi sesi
    // HMAC yang sudah terbit. User yang masih login aktif bisa tetap jalan sampai
    // exp token; cocok untuk "lupa password", BUKAN respons insiden akun diambil alih.
    const ref = getDb().collection(COL.users).doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Data user tidak ditemukan");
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
    if (!snap.exists) throw new Error("Data user tidak ditemukan");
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
    const snap = await getDb().collection(COL.bills).where("user_id", "==", String(userId)).get();
    return snap.docs.map(mapBillDoc);
  },

  async bills_getActive(userId: string): Promise<SheetBill | null> {
    const settings = await getSettings();
    const bills = await this.bills_getByUser(userId);
    if (!bills.length) return null;

    if (settings.periode_aktif) {
      const active = bills.filter((b) => String(b.periode) === String(settings.periode_aktif));
      if (active.length) return active[0];
    }

    return bills.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] ?? null;
  },

  async bills_list(): Promise<SheetBill[]> {
    const snap = await getDb().collection(COL.bills).orderBy("created_at", "desc").limit(1000).get();
    return snap.docs.map(mapBillDoc);
  },

  async bills_create(p: { userId: string; periode: string; nominal?: number; actor_id?: string }): Promise<SheetBill> {
    if (!p.userId || !p.periode) throw new Error("userId dan periode wajib diisi");

    const existing = await getDb().collection(COL.bills)
      .where("user_id", "==", String(p.userId))
      .where("periode", "==", String(p.periode))
      .limit(1)
      .get();

    if (!existing.empty) throw new Error(`Tagihan periode ${p.periode} sudah ada untuk user ini`);

    const settings = await getSettings();
    const user = await this.users_getById(p.userId);
    if (!user) throw new Error("User tidak ditemukan");

    const nominal = Number(p.nominal ?? user.nominal_override ?? settings.nominal_default) || 0;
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

    await getDb().collection(COL.bills).doc(id).set(bill);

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
    const ref = getDb().collection(COL.bills).doc(billId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Tagihan tidak ditemukan");
    const bill = mapBillDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);

    if (bill.status !== "belum_bayar" && bill.status !== "ditolak") {
      throw new Error("Tagihan tidak bisa diklaim dari status " + bill.status);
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
    if (!snap2.exists) throw new Error("Tagihan tidak ditemukan");
    return mapBillDoc(snap2 as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async bills_verify(billId: string, action: "approve" | "reject", actor_id: string): Promise<SheetBill> {
    const ref = getDb().collection(COL.bills).doc(billId);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Tagihan tidak ditemukan");
    const bill = mapBillDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);

    if (bill.status !== "menunggu_verifikasi") throw new Error("Tagihan tidak menunggu verifikasi");

    if (action === "approve") {
      await ref.update({ status: "lunas", updated_at: nowIso() });

      await getDb().collection(COL.transactions).add({
        id: uid("t"),
        tipe: "masuk",
        kategori: "Iuran Kelas",
        nominal: Number(bill.nominal) || 0,
        tanggal_iso: nowIso(),
        keterangan: `Verifikasi pembayaran ${bill.periode} (${bill.kode_konfirmasi})`,
        created_at: nowIso(),
        actor_id,
        bill_id: billId,
      });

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
    if (!snap2.exists) throw new Error("Tagihan tidak ditemukan");
    return mapBillDoc(snap2 as unknown as FirebaseFirestore.QueryDocumentSnapshot);
  },

  async bills_generate(p: { periode: string; actor_id: string }): Promise<{ created: number; periode: string }> {
    const periode = String(p.periode || "").trim();
    if (!periode) throw new Error("Periode wajib diisi");

    const [usersSnap, billsSnap, settings] = await Promise.all([
      getDb().collection(COL.users).get(),
      getDb().collection(COL.bills).where("periode", "==", periode).get(),
      getSettings(),
    ]);

    const users = usersSnap.docs.map(mapUserDoc);
    const existing = new Set(billsSnap.docs.map((d) => String((d.data() as FirebaseFirestore.DocumentData).user_id ?? "")));

    const toCreate = users
      .filter((u) => u.role === "anggota" && u.status === "aktif" && !existing.has(String(u.id)))
      .map((u) => {
        const id = uid("b");
        return {
          id,
          user_id: String(u.id),
          periode,
          nominal: Number(u.nominal_override || settings.nominal_default) || 0,
          status: "belum_bayar" as const,
          kode_konfirmasi: "",
          waktu_klaim: "",
          created_at: nowIso(),
        };
      });

    for (const batchItems of chunkArray(toCreate, 500)) {
      const batch = getDb().batch();
      for (const bill of batchItems) {
        batch.set(getDb().collection(COL.bills).doc(bill.id), bill);
      }
      await batch.commit();
    }

    if (toCreate.length > 0) {
      await getDb().collection(COL.audit).add({
        id: uid("a"),
        waktu_iso: nowIso(),
        actor_id: p.actor_id || "admin",
        action: "bills.generate",
        target: periode,
        detail: `created=${toCreate.length}`,
      });
    }

    return { created: toCreate.length, periode };
  },

  // ---------- TRANSACTIONS ----------
  async transactions_list(params: { tipe?: string; q?: string }): Promise<SheetTransaction[]> {
    let query: FirebaseFirestore.Query = getDb().collection(COL.transactions);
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
      nominal: Number(p.nominal) || 0,
      tanggal_iso: String(p.tanggal_iso || nowIso()),
      keterangan: String(p.keterangan || ""),
      created_at: nowIso(),
    };

    await getDb().collection(COL.transactions).doc(id).set({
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
    const ref = getDb().collection(COL.transactions).doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Transaksi tidak ditemukan");
    const tx = mapTxDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
    const detail = `${tx.tipe}|${tx.kategori}|${tx.nominal}|bill:${tx.bill_id ?? "-"}`;

    if (tx.bill_id) {
      const billSnap = await getDb().collection(COL.bills).doc(tx.bill_id).get();
      const billStatus = billSnap.exists
        ? String((billSnap.data() as FirebaseFirestore.DocumentData).status ?? "")
        : "";
      if (billStatus === "lunas") {
        throw new Error("Transaksi iuran lunas tidak bisa dihapus; gunakan pembatalan (void)");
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
    if (!why) throw new Error("Alasan pembatalan wajib diisi");

    const ref = getDb().collection(COL.transactions).doc(id);
    const snap = await ref.get();
    if (!snap.exists) throw new Error("Transaksi tidak ditemukan");
    const tx = mapTxDoc(snap as unknown as FirebaseFirestore.QueryDocumentSnapshot);
    if (!tx.bill_id) throw new Error("Hanya transaksi iuran terverifikasi yang bisa dibatalkan (void)");
    if (tx.voided_at) throw new Error("Transaksi sudah dibatalkan");

    const billRef = getDb().collection(COL.bills).doc(tx.bill_id);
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

    // ensureCurrentPeriodBills juga menyinkronkan periode_aktif ke periode berjalan.
    await this.ensureCurrentPeriodBills(actor_id || "admin");

    return getSettings();
  },

  // ---------- AUDIT ----------
  async audit_list(limit = 200): Promise<SheetAudit[]> {
    const snap = await getDb().collection(COL.audit).orderBy("waktu_iso", "desc").limit(limit).get();
    return snap.docs.map(mapAuditDoc);
  },

  // ---------- AUTO BILLING ----------
  async ensureCurrentPeriodBills(actor_id = "system"): Promise<{ created: number; periode: string }> {
    const settings = await getSettings();
    const periode = getPeriodeKodeIni(settings.periode_tagihan, new Date());
    if (!periode) return { created: 0, periode: "" };

    // Sinkronkan periode_aktif agar selalu mengikuti periode berjalan (WIB).
    if (settings.periode_aktif !== periode) {
      await getDb().collection(COL.settings).doc("app").set({ periode_aktif: periode }, { merge: true });
      invalidateKey("settings:app");
    }

    // Fast-path: periode ini sudah di-ensure belum lama → skip scan users+bills.
    const last = lastEnsuredPeriod.get(periode);
    if (last && Date.now() - last < ENSURE_TTL_MS) {
      return { created: 0, periode };
    }

    const res = await this.bills_generate({ periode, actor_id });
    lastEnsuredPeriod.set(periode, Date.now());
    return res;
  },

  // ---------- SUMMARY & DASHBOARD ----------
  async summary_get(): Promise<SheetSummary> {
    const [usersSnap, billsSnap, txSnap, settings] = await Promise.all([
      getDb().collection(COL.users).get(),
      getDb().collection(COL.bills).get(),
      getDb().collection(COL.transactions).get(),
      getSettings(),
    ]);

    const users = usersSnap.docs.map(mapUserDoc);
    const bills = billsSnap.docs.map(mapBillDoc);
    const txs = txSnap.docs.map(mapTxDoc);

    return computeSummary({ users, bills, transactions: txs, settings });
  },

  async dashboard_get(userId?: string): Promise<DashboardData> {
    await this.ensureCurrentPeriodBills("system");

    if (userId) {
      const [settingsPublic, summary, billsSnap, txSnap] = await Promise.all([
        this.settings_getPublic(),
        this.summary_get(),
        getDb().collection(COL.bills).where("user_id", "==", String(userId)).get(),
        getDb().collection(COL.transactions).orderBy("tanggal_iso", "desc").limit(50).get(),
      ]);
      return {
        summary,
        bills: billsSnap.docs.map(mapBillDoc),
        settingsPublic,
        recentTransactions: txSnap.docs.map(mapTxDoc),
      };
    }

    const [summary, txSnap, pendingSnap] = await Promise.all([
      this.summary_get(),
      getDb().collection(COL.transactions).orderBy("tanggal_iso", "desc").limit(50).get(),
      getDb().collection(COL.bills).where("status", "==", "menunggu_verifikasi").get(),
    ]);

    return {
      summary,
      recentTransactions: txSnap.docs.map(mapTxDoc),
      pendingBillsCount: pendingSnap.docs.length,
    };
  },
};
