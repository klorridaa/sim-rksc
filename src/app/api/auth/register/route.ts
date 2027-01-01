import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, str } from "@/lib/api-response";
import { hashPassword } from "@/lib/auth";
import { assertRateLimit, clearRateLimit, getClientIp, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

function validateEmail(email: string) {
  // RFC-ish, not perfect, enough for policy check
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(req: Request) {
  return runRoute(async () => {
    const body = await req.json().catch(() => ({}));
    const nama = str(body?.namaLengkap);
    const email = str(body?.email).trim().toLowerCase();
    const password = str(body?.password);
    const confirmPassword = str(body?.confirmPassword);
    const key = rateLimitKey(getClientIp(req), email || "unknown");
    assertRateLimit(key);

    try {
      if (!nama) throw new Error("Nama wajib diisi");
      if (!validateEmail(email)) throw new Error("Email tidak valid");
      if (password.length < 8) throw new Error("Password minimal 8 karakter");
      if (password !== confirmPassword) throw new Error("Konfirmasi password tidak sama");

      const { hash, salt } = await hashPassword(password);
      const created = await sheets.createUser({ nama, email, password_hash: hash, salt });
      clearRateLimit(key);
      return toMember(created);
    } catch (err) {
      hitRateLimit(key);
      throw err;
    }
  }, 201);
}
