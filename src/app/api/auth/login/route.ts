import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, str } from "@/lib/api-response";
import { createSessionToken, setSessionCookie, verifyPin } from "@/lib/auth";

export async function POST(req: Request) {
  return runRoute(async () => {
    const body = await req.json().catch(() => ({}));
    const nim = str(body?.nim);
    const pin = str(body?.pin);
    if (!nim || !pin) throw new Error("NIM dan PIN wajib diisi");

    const row = await sheets.getUserByNim(nim);
    if (!row || !(await verifyPin(pin, String(row.pin_hash), String(row.salt)))) {
      throw new Error("NIM atau PIN salah");
    }
    if (row.status === "pending") throw new Error("Akun menunggu persetujuan admin");
    if (row.status !== "aktif") throw new Error("Akun ditolak");

    const role = row.role === "admin" ? "admin" : "member";
    const token = await createSessionToken({ sub: String(row.id), role, nim: String(row.nim) });
    await setSessionCookie(token);
    return { role, user: toMember(row) };
  });
}
