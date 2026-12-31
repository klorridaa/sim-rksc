/**
 * SIM Kas Kelas (CIPHER) — Backend Google Apps Script
 * Deploy: Web app, Execute as: Me, Who has access: Anyone
 * Script Properties: APPS_SCRIPT_SECRET, (opsional) SPREADSHEET_ID
 * Kontrak: src/lib/sheets-contract.ts
 */

var HEADERS = {
  Users: ["id", "nim", "nama", "pin_hash", "salt", "role", "status", "nomor_wa", "nominal_override", "created_at", "email", "password_hash"],
  Bills: ["id", "user_id", "periode", "nominal", "status", "kode_konfirmasi", "waktu_klaim", "created_at"],
  Transactions: ["id", "tipe", "kategori", "nominal", "tanggal_iso", "keterangan", "created_at"],
  Settings: ["key", "value"],
  Audit: ["id", "waktu_iso", "actor_id", "action", "target", "detail"]
};

var DEFAULT_SETTINGS = {
  periode_tagihan: "bulanan",
  nominal_default: 2000,
  qris_static: "",
  wa_aktif: "",
  periode_aktif: "",
  wa_numbers_json: "[]"
};

var CACHE_TTL = 120;
var CACHE_MAX_BYTES = 100000;
var READ_CACHE_KEYS = [
  "settings.admin", "settings.public", "summary.get", "users.list",
  "bills.list", "transactions.list", "dashboard.member", "dashboard.admin"
];
var READ_ACTIONS = {
  "settings.getAdmin": true,
  "settings.getPublic": true,
  "summary.get": true,
  "users.list": true,
  "users.getByNim": true,
  "users.getByEmail": true,
  "users.getById": true,
  "bills.getByUser": true,
  "bills.getActive": true,
  "bills.list": true,
  "transactions.list": true,
  "audit.list": true,
  "dashboard.get": true
};

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return respond_({ ok: false, error: "Body JSON tidak valid" });
  }

  var expected = PropertiesService.getScriptProperties().getProperty("APPS_SCRIPT_SECRET");
  if (!expected || String(body.secret) !== expected) {
    return respond_({ ok: false, error: "Secret tidak valid" });
  }

  var action = String(body.action || "");
  var payload = body.payload || {};
  if (!action || typeof payload !== "object" || Array.isArray(payload)) {
    return respond_({ ok: false, error: "Action tidak valid" });
  }

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return respond_({ ok: false, error: "Sibuk, coba lagi" });
  }
  try {
    var data = dispatch_(getContext_(), action, payload);
    if (!READ_ACTIONS[action]) invalidateCache_();
    return respond_({ ok: true, data: data });
  } catch (err) {
    return respond_({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

function respond_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Satu konteks spreadsheet per request: openById/getActiveSpreadsheet dipanggil sekali.
function getContext_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("SPREADSHEET_ID");
  return { ss: id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet(), sheets: {}, rows: {} };
}

function sheet_(ctx, name) {
  if (ctx.sheets[name]) return ctx.sheets[name];
  var sheet = ctx.ss.getSheetByName(name);
  if (!sheet) {
    sheet = ctx.ss.insertSheet(name);
    sheet.appendRow(HEADERS[name]);
    sheet.setFrozenRows(1);
    ctx.sheets[name] = sheet;
    return sheet;
  }

  // Pastikan kolom header sesuai HEADERS[name] tanpa mengubah urutan kolom lama.
  var needed = HEADERS[name].length;
  var lastCol = sheet.getLastColumn();
  if (!lastCol || lastCol < needed) {
    sheet.insertColumnsAfter(lastCol || 1, needed - (lastCol || 1));
    // Catatan: ini hanya aman kalau kolom lama persis prefix HEADERS.
    sheet.getRange(1, 1, 1, needed).setValues([HEADERS[name]]);
  }
  ctx.sheets[name] = sheet;
  return sheet;
}

function toRow_(name, obj) {
  return HEADERS[name].map(function (key) {
    var v = obj[key];
    return v === undefined || v === null ? "" : v;
  });
}

function readRows_(ctx, name) {
  if (ctx.rows[name]) return ctx.rows[name];
  var sheet = sheet_(ctx, name);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var headers = HEADERS[name];
  var values = sheet.getRange(2, 1, last - 1, headers.length).getValues();
  var result = values.map(function (row) {
    var obj = {};
    headers.forEach(function (key, i) {
      obj[key] = row[i];
    });
    return obj;
  }).filter(function (obj) {
    return String(obj.id || obj.key || "").length > 0;
  });
  ctx.rows[name] = result;
  return result;
}

function writeRows_(ctx, name, objs) {
  delete ctx.rows[name];
  var sheet = sheet_(ctx, name);
  var headers = HEADERS[name];
  var last = sheet.getLastRow();
  if (!objs.length) {
    if (last > 1) sheet.getRange(2, 1, last - 1, headers.length).clearContent();
    return;
  }
  sheet.getRange(2, 1, objs.length, headers.length).setValues(objs.map(function (o) { return toRow_(name, o); }));
  if (last - 1 > objs.length) {
    sheet.getRange(2 + objs.length, 1, last - 1 - objs.length, headers.length).clearContent();
  }
}

function appendRows_(ctx, name, objs) {
  if (!objs.length) return;
  delete ctx.rows[name];
  var sheet = sheet_(ctx, name);
  var start = Math.max(2, sheet.getLastRow() + 1);
  sheet.getRange(start, 1, objs.length, HEADERS[name].length).setValues(objs.map(function (o) { return toRow_(name, o); }));
}

function updateRow_(ctx, name, id, patch, matchKey) {
  var sheet = sheet_(ctx, name);
  var headers = HEADERS[name];
  var idIdx = headers.indexOf(matchKey || "id");
  if (idIdx === -1) throw new Error("Kolom tidak dikenal: " + (matchKey || "id"));
  Object.keys(patch).forEach(function (key) {
    if (headers.indexOf(key) === -1) throw new Error("Kolom tidak dikenal: " + key);
  });
  var last = sheet.getLastRow();
  var values = last > 1 ? sheet.getRange(2, 1, last - 1, headers.length).getValues() : [];
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][idIdx]) === String(id)) {
      var updated = {};
      headers.forEach(function (key, col) {
        updated[key] = patch[key] !== undefined ? patch[key] : values[i][col];
      });
      sheet.getRange(i + 2, 1, 1, headers.length).setValues([toRow_(name, updated)]);
      delete ctx.rows[name];
      return updated;
    }
  }
  throw new Error("Data tidak ditemukan: " + id);
}

function cacheGet_(key, compute) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get(key);
  if (hit) {
    try { return JSON.parse(hit); } catch (e) {}
  }
  var value = compute();
  cachePut_(key, value);
  return value;
}

function cachePut_(key, value) {
  var json = JSON.stringify(value);
  if (json.length > CACHE_MAX_BYTES) return;
  try { CacheService.getScriptCache().put(key, json, CACHE_TTL); } catch (e) {}
}

function invalidateCache_() {
  try { CacheService.getScriptCache().removeAll(READ_CACHE_KEYS); } catch (e) {}
}

function uid_(prefix) {
  return prefix + "_" + Utilities.getUuid().slice(0, 8);
}

function nowIso_() {
  return new Date().toISOString();
}

function audit_(ctx, actorId, action, target, detail) {
  appendRows_(ctx, "Audit", [{
    id: uid_("a"),
    waktu_iso: nowIso_(),
    actor_id: actorId || "system",
    action: action,
    target: String(target || ""),
    detail: String(detail || "")
  }]);
}

function getSettings_(ctx) {
  var out = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    out[k] = DEFAULT_SETTINGS[k];
  });
  readRows_(ctx, "Settings").forEach(function (r) {
    out[r.key] = r.value;
  });
  out.nominal_default = Number(out.nominal_default) || 0;
  return out;
}

function publicSettings_(ctx) {
  var s = getSettings_(ctx);
  delete s.qris_static;
  return s;
}

function setSettings_(ctx, patch) {
  var rows = readRows_(ctx, "Settings");
  var existing = {};
  rows.forEach(function (r) {
    existing[r.key] = true;
  });
  Object.keys(patch).forEach(function (key) {
    if (!(key in DEFAULT_SETTINGS)) throw new Error("Setting tidak dikenal: " + key);
    var value = patch[key];
    if (key === "nominal_default") value = Number(value) || 0;
    if (existing[key]) {
      rows.forEach(function (r) { if (r.key === key) r.value = value; });
    } else {
      rows.push({ key: key, value: value });
      existing[key] = true;
    }
  });
  writeRows_(ctx, "Settings", rows);
  return getSettings_(ctx);
}

function getActiveBill_(ctx, userId) {
  var settings = getSettings_(ctx);
  var bills = readRows_(ctx, "Bills").filter(function (b) {
    return String(b.user_id) === String(userId);
  });
  if (!bills.length) return null;
  if (settings.periode_aktif) {
    var active = bills.filter(function (b) {
      return String(b.periode) === String(settings.periode_aktif);
    });
    if (active.length) return active[0];
  }
  return bills.sort(function (a, b) {
    return String(b.created_at).localeCompare(String(a.created_at));
  })[0];
}

function requireOne_(list, message) {
  if (!list.length) throw new Error(message);
  return list[0];
}

function transactionsSorted_(ctx) {
  return readRows_(ctx, "Transactions").map(function (t) {
    t.nominal = Number(t.nominal);
    return t;
  }).sort(function (a, b) {
    return String(b.tanggal_iso).localeCompare(String(a.tanggal_iso));
  });
}

function summary_(ctx) {
  var masuk = 0;
  var keluar = 0;
  readRows_(ctx, "Transactions").forEach(function (t) {
    if (t.tipe === "masuk") masuk += Number(t.nominal) || 0;
    if (t.tipe === "keluar") keluar += Number(t.nominal) || 0;
  });
  var bills = readRows_(ctx, "Bills");
  return {
    saldo: masuk - keluar,
    total_masuk: masuk,
    total_keluar: keluar,
    periode_aktif: getSettings_(ctx).periode_aktif,
    pending_verifikasi: bills.filter(function (b) { return b.status === "menunggu_verifikasi"; }).length,
    total_anggota: readRows_(ctx, "Users").filter(function (u) { return u.role === "anggota" && u.status === "aktif"; }).length
  };
}

function dispatch_(ctx, action, p) {
  var users, bills, txs, user, bill, updated, patch;

  switch (action) {
    case "dashboard.get": {
      if (p.userId) {
        var all = cacheGet_("dashboard.member", function () {
          return {
            summary: summary_(ctx),
            bills: readRows_(ctx, "Bills"),
            settingsPublic: publicSettings_(ctx)
          };
        });
        return {
          summary: all.summary,
          bills: all.bills.filter(function (b) { return String(b.user_id) === String(p.userId); }),
          settingsPublic: all.settingsPublic
        };
      }
      return cacheGet_("dashboard.admin", function () {
        bills = readRows_(ctx, "Bills");
        return {
          summary: summary_(ctx),
          recentTransactions: cachedTransactions_(ctx),
          pendingBillsCount: bills.filter(function (b) { return b.status === "menunggu_verifikasi"; }).length
        };
      });
    }
    case "users.create": {
      var email = String(p.email || "").trim().toLowerCase();
      if (!p.nama || !email || !p.password_hash || !p.salt) {
        throw new Error("nama, email, password_hash, salt wajib diisi");
      }
      users = readRows_(ctx, "Users");
      if (users.some(function (u) { return String(u.email).trim().toLowerCase() === email; })) {
        throw new Error("Email sudah terdaftar");
      }
      if (p.nim && users.some(function (u) { return String(u.nim) === String(p.nim); })) {
        throw new Error("NIM sudah terdaftar");
      }
      user = {
        id: uid_("u"),
        nim: String(p.nim || ""),
        nama: String(p.nama),
        email: email,
        pin_hash: String(p.pin_hash || ""),
        password_hash: String(p.password_hash),
        salt: String(p.salt),
        role: p.role === "admin" ? "admin" : "anggota",
        status: "pending",
        nomor_wa: String(p.nomor_wa || ""),
        nominal_override: Number(p.nominal_override) || 0,
        created_at: nowIso_()
      };
      appendRows_(ctx, "Users", [user]);
      audit_(ctx, user.id, "users.create", user.id, "Register " + user.email);
      return user;
    }
    case "users.getByNim":
      return readRows_(ctx, "Users").filter(function (u) { return String(u.nim) === String(p.nim); })[0] || null;
    case "users.getByEmail": {
      var q = String(p.email || "").trim().toLowerCase();
      return readRows_(ctx, "Users").filter(function (u) { return String(u.email).trim().toLowerCase() === q; })[0] || null;
    }
    case "users.getById":
      return readRows_(ctx, "Users").filter(function (u) { return String(u.id) === String(p.id); })[0] || null;
    case "users.list":
      return cacheGet_("users.list", function () { return readRows_(ctx, "Users"); });
    case "users.setStatus": {
      if (["pending", "aktif", "ditolak"].indexOf(p.status) === -1) throw new Error("Status tidak valid");
      updated = updateRow_(ctx, "Users", p.id, { status: p.status });
      audit_(ctx, p.actor_id || "admin", "users.setStatus", p.id, p.status);
      return updated;
    }
    case "users.setNominal": {
      var nominal = p.nominal_override === null || p.nominal_override === "" ? 0 : Number(p.nominal_override);
      if (!isFinite(nominal) || nominal < 0) throw new Error("Nominal override tidak valid");
      updated = updateRow_(ctx, "Users", p.id, { nominal_override: nominal });
      audit_(ctx, p.actor_id || "admin", "users.setNominal", p.id, String(nominal));
      return updated;
    }
    case "settings.getAdmin":
      return cacheGet_("settings.admin", function () { return getSettings_(ctx); });
    case "settings.getPublic":
      return cacheGet_("settings.public", function () { return publicSettings_(ctx); });
    case "settings.update": {
      patch = {};
      Object.keys(p || {}).forEach(function (key) {
        if (key !== "actor_id") patch[key] = p[key];
      });
      updated = setSettings_(ctx, patch);
      audit_(ctx, p.actor_id || "admin", "settings.update", "Settings", Object.keys(patch).join(","));
      return updated;
    }
    case "bills.getByUser":
      return readRows_(ctx, "Bills").filter(function (b) { return String(b.user_id) === String(p.userId); });
    case "bills.getActive":
      return getActiveBill_(ctx, p.userId);
    case "bills.list":
      return cacheGet_("bills.list", function () { return readRows_(ctx, "Bills"); });
    case "bills.create": {
      if (!p.userId || !p.periode) throw new Error("userId dan periode wajib diisi");
      bills = readRows_(ctx, "Bills");
      if (bills.some(function (b) {
        return String(b.user_id) === String(p.userId) && String(b.periode) === String(p.periode);
      })) throw new Error("Tagihan periode " + p.periode + " sudah ada untuk user ini");
      var settings = getSettings_(ctx);
      user = requireOne_(readRows_(ctx, "Users").filter(function (u) { return String(u.id) === String(p.userId); }), "User tidak ditemukan");
      bill = {
        id: uid_("b"),
        user_id: String(p.userId),
        periode: String(p.periode),
        nominal: Number(p.nominal || user.nominal_override || settings.nominal_default),
        status: "belum_bayar",
        kode_konfirmasi: "",
        waktu_klaim: "",
        created_at: nowIso_()
      };
      appendRows_(ctx, "Bills", [bill]);
      audit_(ctx, p.actor_id || "system", "bills.create", bill.id, bill.periode);
      return bill;
    }
    case "bills.claim": {
      bill = requireOne_(readRows_(ctx, "Bills").filter(function (b) { return String(b.id) === String(p.billId); }), "Tagihan tidak ditemukan");
      if (bill.status !== "belum_bayar" && bill.status !== "ditolak") {
        throw new Error("Tagihan tidak bisa diklaim dari status " + bill.status);
      }
      updated = updateRow_(ctx, "Bills", bill.id, {
        status: "menunggu_verifikasi",
        kode_konfirmasi: String(p.kode_konfirmasi || ""),
        waktu_klaim: String(p.waktu_klaim || nowIso_())
      });
      audit_(ctx, p.actor_id || bill.user_id, "bills.claim", bill.id, updated.kode_konfirmasi);
      return updated;
    }
    case "bills.verify": {
      bill = requireOne_(readRows_(ctx, "Bills").filter(function (b) { return String(b.id) === String(p.billId); }), "Tagihan tidak ditemukan");
      if (bill.status !== "menunggu_verifikasi") throw new Error("Tagihan tidak menunggu verifikasi");
      if (p.action === "approve") {
        updated = updateRow_(ctx, "Bills", bill.id, { status: "lunas" });
        appendRows_(ctx, "Transactions", [{
          id: uid_("t"),
          tipe: "masuk",
          kategori: "Iuran Kelas",
          nominal: Number(bill.nominal),
          tanggal_iso: nowIso_(),
          keterangan: "Verifikasi pembayaran " + bill.periode + " (" + bill.kode_konfirmasi + ")",
          created_at: nowIso_()
        }]);
        audit_(ctx, p.actor_id || "admin", "bills.verify", bill.id, "approve");
        return updated;
      }
      updated = updateRow_(ctx, "Bills", bill.id, { status: "belum_bayar", kode_konfirmasi: "", waktu_klaim: "" });
      audit_(ctx, p.actor_id || "admin", "bills.verify", bill.id, "reject");
      return updated;
    }
    case "transactions.list": {
      txs = cachedTransactions_(ctx);
      if (p.tipe && p.tipe !== "semua") txs = txs.filter(function (t) { return t.tipe === p.tipe; });
      if (p.q) {
        var q = String(p.q).toLowerCase();
        txs = txs.filter(function (t) {
          return (String(t.keterangan) + " " + String(t.kategori)).toLowerCase().indexOf(q) !== -1;
        });
      }
      return txs;
    }
    case "transactions.create": {
      if (!p.tipe || ["masuk", "keluar"].indexOf(p.tipe) === -1 || !Number(p.nominal)) {
        throw new Error("Tipe dan nominal transaksi wajib diisi");
      }
      var tx = {
        id: uid_("t"),
        tipe: String(p.tipe),
        kategori: String(p.kategori || "Lainnya"),
        nominal: Number(p.nominal),
        tanggal_iso: String(p.tanggal_iso || nowIso_()),
        keterangan: String(p.keterangan || ""),
        created_at: nowIso_()
      };
      appendRows_(ctx, "Transactions", [tx]);
      audit_(ctx, p.actor_id || "admin", "transactions.create", tx.id, tx.tipe + " " + tx.nominal);
      return tx;
    }
    case "transactions.remove": {
      txs = readRows_(ctx, "Transactions");
      if (!txs.some(function (t) { return String(t.id) === String(p.id); })) {
        throw new Error("Transaksi tidak ditemukan");
      }
      writeRows_(ctx, "Transactions", txs.filter(function (t) { return String(t.id) !== String(p.id); }));
      audit_(ctx, p.actor_id || "admin", "transactions.remove", p.id, "");
      return { id: String(p.id) };
    }
    case "audit.list":
      return readRows_(ctx, "Audit").reverse().slice(0, 200);
    case "summary.get":
      return cacheGet_("summary.get", function () { return summary_(ctx); });
    default:
      throw new Error("Action tidak dikenal: " + action);
  }
}

function cachedTransactions_(ctx) {
  return cacheGet_("transactions.list", function () { return transactionsSorted_(ctx); });
}
