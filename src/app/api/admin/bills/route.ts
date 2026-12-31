import { sheets, toBill } from "@/lib/apps-script";
import { runRoute, READ_CACHE_CONTROL } from "@/lib/api-response";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  return runRoute(async () => {
    await requireAdmin();
    const [billsRows, usersRows] = await Promise.all([sheets.listBills(), sheets.listUsers()]);

    const usersById = new Map(usersRows.map((u) => [String(u.id), u] as const));

    return billsRows.map((b) => {
      const bill = toBill(b);
      const u = usersById.get(String(b.user_id));
      if (u) {
        bill.namaLengkap = String(u.nama);
        bill.email = String(u.email);
      }
      return bill;
    });
  }, 200, READ_CACHE_CONTROL);
}
