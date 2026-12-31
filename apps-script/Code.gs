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

  try {
    return respond_({ ok: true, data: dispatch_(body.action, body.payload || {}) });
  } catch (err) {
    return respond_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function respond_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function db_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty("SPREADSHEET_ID");
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function getSheet_(name) {
  var ss = db_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(HEADERS[name]);
    sheet.setFrozenRows(1);
    return sheet;
  }

  // Pastikan kolom header sesuai HEADERS[name] tanpa mengubah urutan kolom lama.
  var needed = HEADERS[name].length;
  var lastCol = sheet.getLastColumn();
  if (!lastCol || lastCol < needed) {
    sheet.insertColumnsAfter(lastCol || 1, needed - (lastCol || 1));
  }

  // Header baris 1: isi ulang sesuai urutan HEADERS.
  // Catatan: ini hanya aman kalau kolom lama persis prefix HEADERS.
  var headerRange = sheet.getRange(1, 1, 1, needed);
  headerRange.setValues([HEADERS[name]]);

  return sheet;
}

function readRows_(name) {
  var sheet = getSheet_(name);
  var last = sheet.getLastRow();
  if (last < 2) return [];
  var headers = HEADERS[name];
  var values = sheet.getRange(2, 1, last - 1, headers.length).getValues();
  return values.map(function (row) {
    var obj = {};
    headers.forEach(function (key, i) {
      obj[key] = row[i];
    });
    return obj;
  }).filter(function (obj) {
    return String(obj.id || obj.key || "").length > 0;
  });
}

function appendRow_(name, obj) {
  var headers = HEADERS[name];
  var row = headers.map(function (key) {
    var v = obj[key];
    return v === undefined || v === null ? "" : v;
  });
  getSheet_(name).appendRow(row);
  return obj;
}

function updateRow_(name, id, patch, matchKey) {
  var sheet = getSheet_(name);
  var headers = HEADERS[name];
  var last = sheet.getLastRow();
  var values = last > 1 ? sheet.getRange(2, 1, last - 1, headers.length).getValues() : [];
  var idIdx = headers.indexOf(matchKey || "id");
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][idIdx]) === String(id)) {
      var rowNum = i + 2;
      Object.keys(patch).forEach(function (key) {
        var col = headers.indexOf(key);
        if (col === -1) throw new Error("Kolom tidak dikenal: " + key);
        var v = patch[key];
        sheet.getRange(rowNum, col + 1).setValue(v === null || v === undefined ? "" : v);
      });
      var updated = {};
      headers.forEach(function (key, col) {
        updated[key] = patch[key] !== undefined ? patch[key] : values[i][col];
      });
      return updated;
    }
  }
  throw new Error("Data tidak ditemukan: " + id);
}

function uid_(prefix) {
  return prefix + "_" + Utilities.getUuid().slice(0, 8);
}

function nowIso_() {
  return new Date().toISOString();
}

function audit_(actorId, action, target, detail) {
  appendRow_("Audit", {
    id: uid_("a"),
    waktu_iso: nowIso_(),
    actor_id: actorId || "system",
    action: action,
    target: String(target || ""),
    detail: String(detail || "")
  });
}

function getSettings_() {
  var out = {};
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    out[k] = DEFAULT_SETTINGS[k];
  });
  readRows_("Settings").forEach(function (r) {
    out[r.key] = r.value;
  });
  out.nominal_default = Number(out.nominal_default) || 0;
  return out;
}

function setSettings_(patch) {
  var rows = readRows_("Settings");
  var existing = {};
  rows.forEach(function (r) {
    existing[r.key] = true;
  });
  Object.keys(patch).forEach(function (key) {
    if (!(key in DEFAULT_SETTINGS)) throw new Error("Setting tidak dikenal: " + key);
    var value = patch[key];
    if (key === "nominal_default") value = Number(value) || 0;
    if (existing[key]) {
      updateRow_("Settings", key, { value: value }, "key");
    } else {
      appendRow_("Settings", { key: key, value: value });
    }
  });
  return getSettings_();
}

function getActiveBill_(userId) {
  var settings = getSettings_();
  var bills = readRows_("Bills").filter(function (b) {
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

function dispatch_(action, p) {
  switch (action) {
    case "users.create": {
      var email = String(p.email || "").trim().toLowerCase();
      if (!p.nama || !email || !p.password_hash || !p.salt) {
        throw new Error("nama, email, password_hash, salt wajib diisi");
      }
      if (readRows_("Users").some(function (u) { return String(u.email).trim().toLowerCase() === email; })) {
        throw new Error("Email sudah terdaftar");
      }
      if (p.nim && readRows_("Users").some(function (u) { return String(u.nim) === String(p.nim); })) {
        throw new Error("NIM sudah terdaftar");
      }
      var user = {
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
      appendRow_("Users", user);
      audit_(user.id, "users.create", user.id, "Register " + user.email);
      return user;
    }
    case "users.getByNim":
      return readRows_("Users").filter(function (u) { return String(u.nim) === String(p.nim); })[0] || null;
    case "users.getByEmail": {
      var q = String(p.email || "").trim().toLowerCase();
      return readRows_("Users").filter(function (u) { return String(u.email).trim().toLowerCase() === q; })[0] || null;
    }
    case "users.getById":
      return readRows_("Users").filter(function (u) { return String(u.id) === String(p.id); })[0] || null;
    case "users.list":
      return readRows_("Users");
    case "users.setStatus": {
      if (["pending", "aktif", "ditolak"].indexOf(p.status) === -1) throw new Error("Status tidak valid");
      var u = updateRow_("Users", p.id, { status: p.status });
      audit_(p.actor_id || "admin", "users.setStatus", p.id, p.status);
      return u;
    }
    case "users.setNominal": {
      var nominal = p.nominal_override === null || p.nominal_override === "" ? 0 : Number(p.nominal_override);
      if (!isFinite(nominal) || nominal < 0) throw new Error("Nominal override tidak valid");
      var u2 = updateRow_("Users", p.id, { nominal_override: nominal });
      audit_(p.actor_id || "admin", "users.setNominal", p.id, String(nominal));
      return u2;
    }
    case "settings.getAdmin":
      return getSettings_();
    case "settings.getPublic": {
      var s = getSettings_();
      delete s.qris_static;
      return s;
    }
    case "settings.update": {
      var patch = {};
      Object.keys(p || {}).forEach(function (key) {
        if (key !== "actor_id") patch[key] = p[key];
      });
      var updated = setSettings_(patch);
      audit_(p.actor_id || "admin", "settings.update", "Settings", Object.keys(patch).join(","));
      return updated;
    }
    case "bills.getByUser":
      return readRows_("Bills").filter(function (b) { return String(b.user_id) === String(p.userId); });
    case "bills.getActive":
      return getActiveBill_(p.userId);
    case "bills.list":
      return readRows_("Bills");
    case "bills.create": {
      if (!p.userId || !p.periode) throw new Error("userId dan periode wajib diisi");
      var exists = readRows_("Bills").some(function (b) {
        return String(b.user_id) === String(p.userId) && String(b.periode) === String(p.periode);
      });
      if (exists) throw new Error("Tagihan periode " + p.periode + " sudah ada untuk user ini");
      var settings = getSettings_();
      var user = requireOne_(readRows_("Users").filter(function (u) { return String(u.id) === String(p.userId); }), "User tidak ditemukan");
      var bill = {
        id: uid_("b"),
        user_id: String(p.userId),
        periode: String(p.periode),
        nominal: Number(p.nominal || user.nominal_override || settings.nominal_default),
        status: "belum_bayar",
        kode_konfirmasi: "",
        waktu_klaim: "",
        created_at: nowIso_()
      };
      appendRow_("Bills", bill);
      audit_(p.actor_id || "system", "bills.create", bill.id, bill.periode);
      return bill;
    }
    case "bills.claim": {
      var bill = requireOne_(readRows_("Bills").filter(function (b) { return String(b.id) === String(p.billId); }), "Tagihan tidak ditemukan");
      if (bill.status !== "belum_bayar" && bill.status !== "ditolak") {
        throw new Error("Tagihan tidak bisa diklaim dari status " + bill.status);
      }
      var claimed = updateRow_("Bills", bill.id, {
        status: "menunggu_verifikasi",
        kode_konfirmasi: String(p.kode_konfirmasi || ""),
        waktu_klaim: String(p.waktu_klaim || nowIso_())
      });
      audit_(p.actor_id || bill.user_id, "bills.claim", bill.id, claimed.kode_konfirmasi);
      return claimed;
    }
    case "bills.verify": {
      var b2 = requireOne_(readRows_("Bills").filter(function (b) { return String(b.id) === String(p.billId); }), "Tagihan tidak ditemukan");
      if (b2.status !== "menunggu_verifikasi") throw new Error("Tagihan tidak menunggu verifikasi");
      if (p.action === "approve") {
        var verified = updateRow_("Bills", b2.id, { status: "lunas" });
        appendRow_("Transactions", {
          id: uid_("t"),
          tipe: "masuk",
          kategori: "Iuran Kelas",
          nominal: Number(b2.nominal),
          tanggal_iso: nowIso_(),
          keterangan: "Verifikasi pembayaran " + b2.periode + " (" + b2.kode_konfirmasi + ")",
          created_at: nowIso_()
        });
        audit_(p.actor_id || "admin", "bills.verify", b2.id, "approve");
        return verified;
      }
      var rejected = updateRow_("Bills", b2.id, { status: "belum_bayar", kode_konfirmasi: "", waktu_klaim: "" });
      audit_(p.actor_id || "admin", "bills.verify", b2.id, "reject");
      return rejected;
    }
    case "transactions.list": {
      var txs = readRows_("Transactions").map(function (t) {
        t.nominal = Number(t.nominal);
        return t;
      });
      if (p.tipe && p.tipe !== "semua") txs = txs.filter(function (t) { return t.tipe === p.tipe; });
      if (p.q) {
        var q = String(p.q).toLowerCase();
        txs = txs.filter(function (t) {
          return (String(t.keterangan) + " " + String(t.kategori)).toLowerCase().indexOf(q) !== -1;
        });
      }
      return txs.sort(function (a, b) { return String(b.tanggal_iso).localeCompare(String(a.tanggal_iso)); });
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
      appendRow_("Transactions", tx);
      audit_(p.actor_id || "admin", "transactions.create", tx.id, tx.tipe + " " + tx.nominal);
      return tx;
    }
    case "transactions.remove": {
      var sheet = getSheet_("Transactions");
      if (sheet.getLastRow() < 2) throw new Error("Transaksi tidak ditemukan");
      var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, HEADERS.Transactions.length).getValues();
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i][0]) === String(p.id)) {
          sheet.deleteRow(i + 2);
          audit_(p.actor_id || "admin", "transactions.remove", p.id, "");
          return { id: String(p.id) };
        }
      }
      throw new Error("Transaksi tidak ditemukan");
    }
    case "audit.list":
      return readRows_("Audit").reverse().slice(0, 200);
    case "summary.get": {
      var allTx = readRows_("Transactions");
      var masuk = 0;
      var keluar = 0;
      allTx.forEach(function (t) {
        if (t.tipe === "masuk") masuk += Number(t.nominal) || 0;
        if (t.tipe === "keluar") keluar += Number(t.nominal) || 0;
      });
      var bills = readRows_("Bills");
      return {
        saldo: masuk - keluar,
        total_masuk: masuk,
        total_keluar: keluar,
        periode_aktif: getSettings_().periode_aktif,
        pending_verifikasi: bills.filter(function (b) { return b.status === "menunggu_verifikasi"; }).length,
        total_anggota: readRows_("Users").filter(function (u) { return u.role === "anggota" && u.status === "aktif"; }).length
      };
    }
    default:
      throw new Error("Action tidak dikenal: " + action);
  }
}
