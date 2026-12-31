import { sheets, toMember } from "@/lib/apps-script";
import { runRoute, str } from "@/lib/api-response";
import { hashPin } from "@/lib/auth";

export async function POST(req: Request) {
  return runRoute(async () => {
    const body = await req.json().catch(() => ({}));
    const nim = str(body?.nim);
    const nama = str(body?.namaLengkap);
    const pin = str(body?.pin);
    if (!/^\d{9,}$/.test(nim)) throw new Error("NIM harus angka (min 9 digit)");
    if (!nama) throw new Error("Nama wajib diisi");
    if (!/^\d{4,6}$/.test(pin)) throw new Error("PIN harus 4-6 digit angka");

    const { hash, salt } = await hashPin(pin);
    const created = await sheets.createUser({ nim, nama, pin_hash: hash, salt });
    return toMember(created);
  }, 201);
}
