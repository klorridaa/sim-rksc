import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, str } from "@/lib/api-response";
import { DUMMY_HASH, DUMMY_SALT, createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";
import { assertRateLimit, clearRateLimit, getClientIp, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { ValidationError } from "@/lib/errors";

// Defense-in-depth: limiter email-saja lebih longgar (15/15 menit) untuk tahan
// serangan terdistribusi banyak IP ke 1 akun; limiter IP+email tetap 5/15 menit.
const EMAIL_LIMIT = { limit: 15, windowMs: 15 * 60 * 1000 };

export async function POST(req: Request) {
  return runRoute(async () => {
    const body = await req.json().catch(() => ({}));
    const email = str(body?.email).trim().toLowerCase();
    const password = str(body?.password);
    if (!email || !password) throw new ValidationError("email dan password wajib diisi");

    const ipKey = rateLimitKey(getClientIp(req), email);
    const emailKey = `email:${email}`;
    assertRateLimit(ipKey);
    assertRateLimit(emailKey, EMAIL_LIMIT);

    const row = await sheets.getUserByEmail(email);
    // Selalu jalankan PBKDF2 (dummy bila user tidak ada) agar waktu respons
    // "email tidak terdaftar" vs "password salah" setara (anti enumerasi akun).
    const targetSalt = row ? String(row.salt) : DUMMY_SALT;
    const targetHash = row ? String(row.password_hash) : DUMMY_HASH;
    const passwordOk = await verifyPassword(password, targetHash, targetSalt);

    if (!row || !passwordOk) {
      hitRateLimit(ipKey);
      hitRateLimit(emailKey, EMAIL_LIMIT);
      throw new ValidationError("Email atau password salah");
    }
    if (row.status === "pending") {
      hitRateLimit(ipKey);
      hitRateLimit(emailKey, EMAIL_LIMIT);
      throw new ValidationError("Akun menunggu persetujuan admin");
    }
    if (row.status !== "aktif") {
      hitRateLimit(ipKey);
      hitRateLimit(emailKey, EMAIL_LIMIT);
      throw new ValidationError("Akun ditolak");
    }

    clearRateLimit(ipKey);
    clearRateLimit(emailKey);
    const role = row.role === "admin" ? "admin" : "member";
    const mustChangePassword = row.must_change_password === true;
    const token = await createSessionToken({ sub: String(row.id), role, email: String(row.email), mustChangePassword });
    await setSessionCookie(token);
    return { role, mustChangePassword, user: toMember(row) };
  });
}
