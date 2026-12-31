import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, str } from "@/lib/api-response";
import { createSessionToken, setSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  return runRoute(async () => {
    const body = await req.json().catch(() => ({}));
    const email = str(body?.email).trim().toLowerCase();
    const password = str(body?.password);
    if (!email || !password) throw new Error("email dan password wajib diisi");

    const row = await sheets.getUserByEmail(email);
    if (!row || !(await verifyPassword(password, String(row.password_hash), String(row.salt)))) {
      throw new Error("Email atau password salah");
    }
    if (row.status === "pending") throw new Error("Akun menunggu persetujuan admin");
    if (row.status !== "aktif") throw new Error("Akun ditolak");

    const role = row.role === "admin" ? "admin" : "member";
    const token = await createSessionToken({ sub: String(row.id), role, email: String(row.email) });
    await setSessionCookie(token);
    return { role, user: toMember(row) };
  });
}
