import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, str } from "@/lib/api-response";
import { hashPassword } from "@/lib/auth";
import { assertRateLimit, clearRateLimit, getClientIp, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";
import { ValidationError } from "@/lib/errors";

function validateEmail(email: string) {
  // RFC-ish, not perfect, enough for policy check
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// Defense-in-depth: limiter email-saja lebih longgar (15/15 menit) untuk tahan
// serangan terdistribusi banyak IP ke 1 akun; limiter IP+email tetap 5/15 menit.
const EMAIL_LIMIT = { limit: 15, windowMs: 15 * 60 * 1000 };

export async function POST(req: Request) {
  return runRoute(async () => {
    const body = await req.json().catch(() => ({}));
    const nama = str(body?.namaLengkap);
    const email = str(body?.email).trim().toLowerCase();
    const password = str(body?.password);
    const confirmPassword = str(body?.confirmPassword);
    const ipKey = rateLimitKey(getClientIp(req), email || "unknown");
    const emailKey = `email:${email || "unknown"}`;
    assertRateLimit(ipKey);
    assertRateLimit(emailKey, EMAIL_LIMIT);

    try {
      if (!nama) throw new ValidationError("Nama wajib diisi");
      if (!validateEmail(email)) throw new ValidationError("Email tidak valid");
      if (password.length < 8) throw new ValidationError("Password minimal 8 karakter");
      if (password !== confirmPassword) throw new ValidationError("Konfirmasi password tidak sama");

      const { hash, salt } = await hashPassword(password);
      const created = await sheets.createUser({ nama, email, password_hash: hash, salt });
      clearRateLimit(ipKey);
      clearRateLimit(emailKey);
      return toMember(created);
    } catch (err) {
      hitRateLimit(ipKey);
      hitRateLimit(emailKey, EMAIL_LIMIT);
      throw err;
    }
  }, 201);
}
