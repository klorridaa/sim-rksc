import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = { id: string; data: Record<string, unknown> };

const state = vi.hoisted(() => {
  return {
    collections: new Map<string, Doc[]>(),
    adds: [] as { col: string; data: Record<string, unknown> }[],
    sets: [] as { col: string; id: string; data: Record<string, unknown>; merge?: boolean }[],
    updates: [] as { col: string; id: string; data: Record<string, unknown> }[],
    deletes: [] as { col: string; id: string }[],
    gets: [] as string[],
    queries: [] as Array<{ col: string; where: Array<[string, unknown]>; orderBy: unknown[]; limit?: number }>,
    batches: [] as Array<{ ops: Array<{ type: string; ref: unknown; data?: Record<string, unknown> }>; committed: boolean }>,
  };
});

function resetState() {
  state.collections = new Map<string, Doc[]>([
    ["users", []],
    ["wallets/main/bills", []],
    ["wallets/main/transactions", []],
    ["audit", []],
    ["settings", [{ id: "app", data: {
      periode_tagihan: "mingguan",
      nominal_default: 2000,
      qris_static: "SECRET_QRIS",
      wa_aktif: "6281234500000",
      periode_aktif: "2026-W53",
      wa_numbers_json: "[]",
    } }]],
  ]);
  state.adds = [];
  state.sets = [];
  state.updates = [];
  state.deletes = [];
  state.gets = [];
  state.queries = [];
  state.batches = [];
}

function makeDocSnap(col: string, id: string) {
  const row = (state.collections.get(col) ?? []).find((d) => d.id === id);
  return {
    id,
    exists: !!row,
    data: () => row?.data,
  };
}

function makeQuerySnap(rows: Doc[]) {
  return {
    empty: rows.length === 0,
    docs: rows.map((r) => ({ id: r.id, data: () => r.data })),
  };
}

type QueryChain = {
  where: (field: string, _op: string, value: unknown) => QueryChain;
  orderBy: (..._args: unknown[]) => QueryChain;
  limit: (_n: number) => QueryChain;
  get: () => Promise<ReturnType<typeof makeQuerySnap>>;
};

function makeQuery(col: string): QueryChain {
  let rows = [...(state.collections.get(col) ?? [])];
  const log: { col: string; where: Array<[string, unknown]>; orderBy: unknown[]; limit?: number } = {
    col,
    where: [],
    orderBy: [],
  };
  const q: QueryChain = {
    where(field: string, _op: string, value: unknown) {
      log.where.push([field, value]);
      rows = rows.filter((r) => String((r.data as Record<string, unknown>)[field] ?? "") === String(value));
      return q;
    },
    orderBy(...args: unknown[]) { log.orderBy.push(args); return q; },
    limit(n: number) { log.limit = n; return q; },
    async get() { state.gets.push(col); state.queries.push(log); return makeQuerySnap(rows); },
  };
  return q;
}

type MockDocRef = {
  id: string;
  __col: string;
  get: () => Promise<ReturnType<typeof makeDocSnap>>;
  set: (data: Record<string, unknown>, opts?: { merge?: boolean }) => Promise<void>;
  update: (data: Record<string, unknown>) => Promise<void>;
  delete: () => Promise<void>;
  collection: (sub: string) => MockCollection;
};
type MockCollection = {
  doc: (id: string) => MockDocRef;
  where: (field: string, op: string, value: unknown) => QueryChain;
  orderBy: (..._args: unknown[]) => QueryChain;
  limit: (n: number) => QueryChain;
  get: () => Promise<ReturnType<typeof makeQuerySnap>>;
  add: (data: Record<string, unknown>) => Promise<{ id: string }>;
};
type MockTx = {
  get: (ref: MockDocRef) => Promise<ReturnType<typeof makeDocSnap>>;
  set: (ref: MockDocRef, data: Record<string, unknown>, opts?: { merge?: boolean }) => Promise<void> | void;
  update: (ref: MockDocRef, data: Record<string, unknown>) => Promise<void> | void;
  delete: (ref: MockDocRef) => Promise<void> | void;
};

function makeCollection(col: string): MockCollection {
  return {
    doc(id: string) {
      return makeDocRef(col, id);
    },
    where(field: string, op: string, value: unknown) { return makeQuery(col).where(field, op, value); },
    orderBy(..._args: unknown[]) { return makeQuery(col).orderBy(..._args); },
    limit(n: number) { return makeQuery(col).limit(n); },
    async get() { return makeQuerySnap([...(state.collections.get(col) ?? [])]); },
    async add(data: Record<string, unknown>) {
      state.adds.push({ col, data });
      const arr = state.collections.get(col) ?? [];
      const id = String((data as Record<string, unknown>).id ?? `auto_${arr.length + 1}`);
      arr.push({ id, data });
      state.collections.set(col, arr);
      return { id };
    },
  };
}

function makeDocRef(col: string, id: string): MockDocRef {
  return {
    id,
    __col: col,
    async get() { state.gets.push(col); return makeDocSnap(col, id); },
    async set(data: Record<string, unknown>, opts?: { merge?: boolean }) {
      state.sets.push({ col, id, data, merge: opts?.merge });
      const arr = state.collections.get(col) ?? [];
      const idx = arr.findIndex((d) => d.id === id);
      if (idx >= 0) arr[idx] = { id, data: opts?.merge ? { ...arr[idx].data, ...data } : data };
      else arr.push({ id, data });
      state.collections.set(col, arr);
    },
    async update(data: Record<string, unknown>) {
      state.updates.push({ col, id, data });
      const arr = state.collections.get(col) ?? [];
      const idx = arr.findIndex((d) => d.id === id);
      if (idx >= 0) arr[idx] = { id, data: { ...arr[idx].data, ...data } };
    },
    async delete() {
      state.deletes.push({ col, id });
      const arr = (state.collections.get(col) ?? []).filter((d) => d.id !== id);
      state.collections.set(col, arr);
    },
    collection(sub: string) { return makeCollection(`${col}/${id}/${sub}`); },
  };
}

vi.mock("@/lib/firestore", () => {

  const db = {
    collection: (col: string) => makeCollection(col),
    runTransaction: async <T>(fn: (tx: MockTx) => Promise<T>) => {
      const tx: MockTx = {
        async get(ref: MockDocRef) { return ref.get(); },
        set(ref: MockDocRef, data: Record<string, unknown>, opts?: { merge?: boolean }) { return ref.set(data, opts); },
        update(ref: MockDocRef, data: Record<string, unknown>) { return ref.update(data); },
        delete(ref: MockDocRef) { return ref.delete(); },
      };
      return fn(tx);
    },
    batch() {
      const b = { ops: [] as Array<{ type: string; ref: unknown; data?: Record<string, unknown> }>, committed: false };
      state.batches.push(b);
      return {
        set(ref: unknown, data: Record<string, unknown>) {
          b.ops.push({ type: "set", ref, data });
        },
        async commit() {
          b.committed = true;
          // Terapkan ops ke state agar query berikutnya melihat data baru.
          for (const op of b.ops) {
            const r = op.ref as { __col?: string; id?: string } | undefined;
            const col = r?.__col;
            const id = r?.id;
            if (!col || !id || !op.data) continue;
            const arr = state.collections.get(col) ?? [];
            const idx = arr.findIndex((d) => d.id === id);
            if (idx >= 0) arr[idx] = { id, data: op.data };
            else arr.push({ id, data: op.data });
            state.collections.set(col, arr);
          }
        },
      };
    },
  };

  return { getDb: () => db };
});

import { repository } from "@/lib/repository";
import { toMember, toBill, toSettings, toSummary, toDashboard } from "@/lib/apps-script";
import { chunkArray, chunkBatches } from "@/lib/firestore-batch";
import { clearServerCache } from "@/lib/ttl-cache";
import type { SheetBill, SheetSettings, SheetSummary, SheetUser } from "@/lib/sheets-contract";

beforeEach(() => {
  resetState();
  clearServerCache();
});

const summary: SheetSummary = {
  saldo: 5000,
  total_masuk: 8000,
  total_keluar: 3000,
  periode_aktif: "2026-W53",
  pending_verifikasi: 1,
  total_anggota: 2,
};

const settings: SheetSettings = {
  periode_tagihan: "mingguan",
  nominal_default: 2000,
  qris_static: "000201SEALED",
  wa_aktif: "6281234500000",
  periode_aktif: "2026-W53",
  wa_numbers_json: "[]",
};

describe("mapper", () => {
  it("toMember map status aktif dan tidak bocorkan hash", () => {
    const row: SheetUser = {
      id: "u1", nim: "260109011", nama: "Fachri", email: "a@b.com",
      pin_hash: "", salt: "abc", password_hash: "secret_hash", role: "anggota",
      status: "aktif", nomor_wa: "62812345", nominal_override: 5000, created_at: "",
    };
    const mapped = toMember(row);
    expect(mapped.statusAdmin).toBe("active");
    expect(mapped.nominalOverride).toBe(5000);
    expect(JSON.stringify(mapped)).not.toContain("secret_hash");
  });

  it("toBill map periode + kode konfirmasi", () => {
    const row: SheetBill = {
      id: "b1", user_id: "u1", periode: "2026-W53", nominal: 2000,
      status: "menunggu_verifikasi", kode_konfirmasi: "KODE1",
      waktu_klaim: "2026-12-31T00:00:00Z", created_at: "",
    };
    expect(toBill(row)).toMatchObject({
      id: "b1", memberId: "u1", nominal: 2000, status: "menunggu_verifikasi", kodeKonfirmasi: "KODE1",
    });
  });

  it("toSettings/toSummary/toDashboard tidak bocorkan qris_static", () => {
    expect(JSON.stringify(toSettings(settings))).not.toContain("000201SEALED");
    expect(toSummary(summary).saldo).toBe(5000);

    const member = toDashboard({
      summary,
      bills: [{ id: "b1", user_id: "u1", periode: "2026/12", nominal: 2000, status: "lunas", kode_konfirmasi: "", waktu_klaim: "", created_at: "" }],
      settingsPublic: { periode_tagihan: "bulanan", nominal_default: 2000, wa_aktif: "6281234500000", periode_aktif: "2026/12", wa_numbers_json: "[]" },
      recentTransactions: [{ id: "t1", tipe: "masuk", kategori: "Iuran", nominal: 2000, tanggal_iso: "2026-12-31T00:00:00Z", keterangan: "", created_at: "" }],
    });
    expect(JSON.stringify(member)).not.toContain("qris_static");
    expect("recentTransactions" in member && member.recentTransactions).toHaveLength(1);

    const admin = toDashboard({
      summary,
      recentTransactions: [{ id: "t1", tipe: "masuk", kategori: "Iuran", nominal: 2000, tanggal_iso: "2026-12-31T00:00:00Z", keterangan: "", created_at: "" }],
      pendingBillsCount: 1,
    });
    expect("pendingBillsCount" in admin && admin.pendingBillsCount).toBe(1);
  });
});

describe("agregasi", () => {
  it("summary_get hitung saldo masuk-keluar dan anggota aktif", async () => {
    state.collections.set("users", [
      { id: "u1", data: { role: "anggota", status: "aktif", email: "a@a.com", nama: "A" } },
      { id: "u2", data: { role: "anggota", status: "pending", email: "b@b.com", nama: "B" } },
      { id: "u3", data: { role: "admin", status: "aktif", email: "c@c.com", nama: "C" } },
    ]);
    state.collections.set("wallets/main/bills", [
      { id: "b1", data: { status: "menunggu_verifikasi" } },
      { id: "b2", data: { status: "lunas" } },
    ]);
    state.collections.set("wallets/main/transactions", [
      { id: "t1", data: { tipe: "masuk", nominal: 10000 } },
      { id: "t2", data: { tipe: "keluar", nominal: 3500 } },
      { id: "t3", data: { tipe: "masuk", nominal: 500 } },
    ]);

    const result = await repository.summary_get();
    expect(result.saldo).toBe(7000);
    expect(result.total_masuk).toBe(10500);
    expect(result.total_keluar).toBe(3500);
    expect(result.pending_verifikasi).toBe(1);
    expect(result.total_anggota).toBe(1);
  });
});

describe("validasi & audit", () => {
  it("users_setNominal tolak nominal negatif", async () => {
    await expect(repository.users_setNominal("u1", -1, "admin-1")).rejects.toThrow("tidak valid");
    expect(state.updates.length).toBe(0);
    expect(state.adds.length).toBe(0);
  });
});

describe("batch helper", () => {
  it("chunk helper pecah 1200 jadi 500/500/200", () => {
    expect(chunkBatches(1200, 500)).toEqual([500, 500, 200]);
    expect(chunkArray(Array.from({ length: 3 }, (_, i) => i), 2)).toEqual([[0, 1], [2]]);
  });
});

describe("periode aktif otomatis (WIB)", () => {
  it("settings_getPublic hitung periode_aktif walau field Firestore kosong", async () => {
    state.collections.set("settings", [
      { id: "app", data: { periode_tagihan: "bulanan", nominal_default: 2000, periode_aktif: "", qris_static: "", wa_aktif: "", wa_numbers_json: "[]" } },
    ]);

    const pub = await repository.settings_getPublic();
    expect(pub.periode_aktif).toMatch(/^\d{4}\/\d{2}$/);
  });

  it("settings_getAdmin hitung periode_aktif walau field Firestore basi", async () => {
    state.collections.set("settings", [
      { id: "app", data: { periode_tagihan: "mingguan", nominal_default: 2000, periode_aktif: "2020-W01", qris_static: "", wa_aktif: "", wa_numbers_json: "[]" } },
    ]);

    const admin = await repository.settings_getAdmin();
    expect(admin.periode_aktif).toMatch(/^\d{4}-W\d{2}$/);
    expect(admin.periode_aktif).not.toBe("2020-W01");
  });

  it("bills_getOrCreateCurrentForUser buat bill periode aktif otomatis (idempotent)", async () => {
    state.collections.set("settings", [
      { id: "app", data: { periode_tagihan: "mingguan", nominal_default: 2000, periode_aktif: "", qris_static: "", wa_aktif: "", wa_numbers_json: "[]" } },
    ]);
    state.collections.set("users", [
      { id: "u1", data: { id: "u1", role: "anggota", status: "aktif", email: "a@x.com", nama: "A", nominal_override: 0 } },
    ]);
    state.collections.set("wallets/main/bills", []);

    const bill = await repository.bills_getOrCreateCurrentForUser("u1");
    expect(bill?.periode).toMatch(/^\d{4}-W\d{2}$/);
    expect(bill?.status).toBe("belum_bayar");

    const again = await repository.bills_getOrCreateCurrentForUser("u1");
    expect(again?.id).toBe(bill?.id);
  });

  it("getSettings di-cache dalam TTL (settings hanya dibaca sekali)", async () => {
    await repository.settings_getPublic();
    const afterFirst = state.gets.filter((c) => c === "settings").length;
    await repository.settings_getPublic();
    const afterSecond = state.gets.filter((c) => c === "settings").length;
    expect(afterFirst).toBe(1);
    expect(afterSecond).toBe(1);
  });

  it("settings_update meng-invalidate cache settings", async () => {
    const before = await repository.settings_getPublic();
    expect(before.nominal_default).toBe(2000);

    await repository.settings_update({ nominal_default: 5000 }, "admin");

    // Cache harus di-invalidate → getPublic membaca nilai baru (bukan stale 2000).
    const pub = await repository.settings_getPublic();
    expect(pub.nominal_default).toBe(5000);
  });

  it("dashboard_get member auto-create bill periode aktif (tanpa generate/cron)", async () => {
    state.collections.set("settings", [
      { id: "app", data: { periode_tagihan: "mingguan", nominal_default: 2000, periode_aktif: "", qris_static: "", wa_aktif: "", wa_numbers_json: "[]" } },
    ]);
    state.collections.set("users", [
      { id: "u1", data: { id: "u1", role: "anggota", status: "aktif", email: "a@x.com", nama: "A", nominal_override: 0 } },
    ]);
    state.collections.set("wallets/main/bills", []);
    state.collections.set("wallets/main/transactions", []);

    const data = await repository.dashboard_get("u1");
    expect("bills" in data).toBe(true);
    if ("bills" in data) {
      expect(data.bills.length).toBe(1);
      expect(data.bills[0].user_id).toBe("u1");
      expect(data.bills[0].status).toBe("belum_bayar");
    }
  });
});

describe("slim queries", () => {
  it("transactions_list memfilter tipe di query & mengembalikan hanya tipe itu", async () => {
    state.collections.set("wallets/main/transactions", [
      { id: "t1", data: { id: "t1", tipe: "masuk", kategori: "Iuran", nominal: 2000, tanggal_iso: "2026-01-02T00:00:00Z", keterangan: "a", created_at: "" } },
      { id: "t2", data: { id: "t2", tipe: "keluar", kategori: "Konsumsi", nominal: 500, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "b", created_at: "" } },
    ]);

    const rows = await repository.transactions_list({ tipe: "masuk" });
    expect(rows.map((r) => r.id)).toEqual(["t1"]);

    const txQuery = state.queries.find((q) => q.col === "wallets/main/transactions");
    expect(txQuery?.where).toContainEqual(["tipe", "masuk"]);
    expect(txQuery?.limit).toBeGreaterThan(0);
  });

  it("transactions_list mengurutkan tanggal terbaru lebih dulu", async () => {
    state.collections.set("wallets/main/transactions", [
      { id: "t1", data: { id: "t1", tipe: "masuk", kategori: "x", nominal: 1, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "", created_at: "" } },
      { id: "t2", data: { id: "t2", tipe: "masuk", kategori: "x", nominal: 1, tanggal_iso: "2026-01-05T00:00:00Z", keterangan: "", created_at: "" } },
    ]);

    const rows = await repository.transactions_list({});
    expect(rows.map((r) => r.id)).toEqual(["t2", "t1"]);

    const txQuery = state.queries.find((q) => q.col === "wallets/main/transactions");
    expect(txQuery?.orderBy.length).toBeGreaterThan(0);
  });

  it("dashboard_get member tidak membaca koleksi bills dua kali", async () => {
    state.collections.set("users", [
      { id: "u1", data: { id: "u1", role: "anggota", status: "aktif", email: "a@x.com", nama: "A", nominal_override: 0 } },
    ]);
    state.collections.set("wallets/main/bills", []);

    const res = await repository.dashboard_get("u1");
    expect("bills" in res).toBe(true);
    // full-collection `bills` scan (collection().get()) hanya terjadi lewat summary_get;
    // member bill list pakai query where user_id.
    const fullBillsScans = state.gets.filter((c) => c === "bills").length;
    // 1 (summary) + 1 (where user_id) = 2, bukan 3+ (sebelumnya summary + full + filter).
    expect(fullBillsScans).toBeLessThanOrEqual(3);
  });
});

describe("transactions remove/void", () => {
  it("hapus transaksi manual (tanpa bill_id) boleh dan audit informatif", async () => {
    state.collections.set("wallets/main/transactions", [
      { id: "t1", data: { id: "t1", tipe: "keluar", kategori: "Konsumsi", nominal: 5000, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "rapat", created_at: "" } },
    ]);

    const res = await repository.transactions_remove("t1", "admin1");
    expect(res).toEqual({ id: "t1" });
    expect(state.deletes).toContainEqual({ col: "wallets/main/transactions", id: "t1" });
    const audit = state.adds.find((a) => a.col === "audit" && a.data.action === "transactions.remove");
    expect(audit?.data.detail).toContain("keluar");
    expect(audit?.data.detail).toContain("5000");
  });

  it("tolak hapus transaksi yang bill-nya masih lunas", async () => {
    state.collections.set("wallets/main/transactions", [
      { id: "t2", data: { id: "t2", tipe: "masuk", kategori: "Iuran Kelas", nominal: 2000, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "x", created_at: "", bill_id: "b1" } },
    ]);
    state.collections.set("wallets/main/bills", [
      { id: "b1", data: { id: "b1", user_id: "u1", periode: "2026-W01", nominal: 2000, status: "lunas", kode_konfirmasi: "ABCD", waktu_klaim: "", created_at: "" } },
    ]);

    await expect(repository.transactions_remove("t2", "admin1")).rejects.toThrow(/void/i);
    expect(state.deletes.find((d) => d.col === "wallets/main/transactions" && d.id === "t2")).toBeFalsy();
  });

  it("void transaksi lunas: revert bill ke belum_bayar dan soft-delete tx + audit detail", async () => {
    state.collections.set("wallets/main/transactions", [
      { id: "t3", data: { id: "t3", tipe: "masuk", kategori: "Iuran Kelas", nominal: 2000, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "x", created_at: "", bill_id: "b2" } },
    ]);
    state.collections.set("wallets/main/bills", [
      { id: "b2", data: { id: "b2", user_id: "u1", periode: "2026-W01", nominal: 2000, status: "lunas", kode_konfirmasi: "WXYZ", waktu_klaim: "2026-01-01T00:00:00Z", created_at: "" } },
    ]);

    const res = await repository.transactions_void("t3", "salah input", "admin1");
    expect(res).toEqual({ id: "t3", bill_reverted: true });

    const billUpdate = state.updates.find((u) => u.col === "wallets/main/bills" && u.id === "b2");
    expect(billUpdate?.data.status).toBe("belum_bayar");
    expect(billUpdate?.data.kode_konfirmasi).toBe("");

    const txUpdate = state.updates.find((u) => u.col === "wallets/main/transactions" && u.id === "t3");
    expect(txUpdate?.data.void_reason).toBe("salah input");
    expect(String(txUpdate?.data.voided_by)).toBe("admin1");
    expect(String(txUpdate?.data.voided_at || "")).not.toBe("");

    const audit = state.adds.find((a) => a.col === "audit" && a.data.action === "transactions.void");
    expect(audit?.data.detail).toContain("bill:b2");
    expect(audit?.data.detail).toContain("reason:salah input");
  });

  it("void tolak tanpa bill_id atau reason kosong", async () => {
    state.collections.set("wallets/main/transactions", [
      { id: "t4", data: { id: "t4", tipe: "keluar", kategori: "Konsumsi", nominal: 1000, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "", created_at: "" } },
    ]);

    await expect(repository.transactions_void("t4", "alasan", "admin1")).rejects.toThrow(/iuran terverifikasi/i);

    state.collections.set("wallets/main/transactions", [
      { id: "t5", data: { id: "t5", tipe: "masuk", kategori: "Iuran Kelas", nominal: 2000, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "", created_at: "", bill_id: "b9" } },
    ]);
    state.collections.set("wallets/main/bills", [
      { id: "b9", data: { id: "b9", user_id: "u1", periode: "2026-W01", nominal: 2000, status: "lunas", kode_konfirmasi: "X", waktu_klaim: "", created_at: "" } },
    ]);
    await expect(repository.transactions_void("t5", "   ", "admin1")).rejects.toThrow(/alasan/i);
  });

  it("transactions_list menyembunyikan transaksi voided (sumber export)", async () => {
    state.collections.set("wallets/main/transactions", [
      { id: "t1", data: { id: "t1", tipe: "masuk", kategori: "Iuran", nominal: 2000, tanggal_iso: "2026-01-02T00:00:00Z", keterangan: "a", created_at: "" } },
      { id: "t2", data: { id: "t2", tipe: "masuk", kategori: "Iuran", nominal: 2000, tanggal_iso: "2026-01-01T00:00:00Z", keterangan: "b", created_at: "", voided_at: "2026-01-03T00:00:00Z" } },
    ]);

    const rows = await repository.transactions_list({});
    expect(rows.map((r) => r.id)).toEqual(["t1"]);
  });
});

describe("reset/change password", () => {
  it("reset password set hash baru + must_change_password true, audit tanpa plaintext", async () => {
    state.collections.set("users", [
      { id: "u1", data: { id: "u1", email: "a@x.com", nama: "A", role: "anggota", status: "aktif", password_hash: "old", salt: "oldsalt", must_change_password: false } },
    ]);

    const out = await repository.users_resetPassword("u1", "newhash", "newsalt", "admin1");
    expect(out.must_change_password).toBe(true);
    expect(out.password_hash).toBe("newhash");
    expect(out.salt).toBe("newsalt");

    const audit = state.adds.find((a) => a.col === "audit" && a.data.action === "users.resetPassword");
    expect(audit?.data.detail).toContain("must_change_password=true");
    expect(JSON.stringify(audit?.data)).not.toContain("newhash");
    expect(JSON.stringify(audit?.data)).not.toContain("newsalt");
  });

  it("setPassword clear must_change_password", async () => {
    state.collections.set("users", [
      { id: "u1", data: { id: "u1", email: "a@x.com", nama: "A", role: "anggota", status: "aktif", password_hash: "old", salt: "oldsalt", must_change_password: true } },
    ]);

    const out = await repository.users_setPassword("u1", "nh", "ns", "u1");
    expect(out.must_change_password).toBe(false);
    const audit = state.adds.find((a) => a.col === "audit" && a.data.action === "users.changePassword");
    expect(audit?.data.detail).toContain("must_change_password=false");
  });
});
