import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, str } from "@/lib/api-response";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";
import { assertRateLimit, clearRateLimit, getClientIp, hitRateLimit, rateLimitKey } from "@/lib/rate-limit";

export async function POST(req: Request) {
  return runRoute(async () => {
    const body = await req.json().catch(() => ({}));
    const email = str(body?.email).trim().toLowerCase();
    const password = str(body?.password);
    if (!email || !password) throw new Error("email dan password wajib diisi");

    const key = rateLimitKey(getClientIp(req), email);
    assertRateLimit(key);

    const row = await sheets.getUserByEmail(email);
    if (!row || !(await verifyPassword(password, String(row.password_hash), String(row.salt)))) {
      hitRateLimit(key);
      throw new Error("Email atau password salah");
    }
    if (row.status === "pending") {
      hitRateLimit(key);
      throw new Error("Akun menunggu persetujuan admin");
    }
    if (row.status !== "aktif") {
      hitRateLimit(key);
      throw new Error("Akun ditolak");
    }

    clearRateLimit(key);
    const role = row.role === "admin" ? "admin" : "member";
    const token = await createSessionToken({ sub: String(row.id), role, email: String(row.email) });
    await setSessionCookie(token);
    return { role, user: toMember(row) };
  });
}
