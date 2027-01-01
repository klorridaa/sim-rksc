import { requireAuth } from "@/lib/auth";
import { READ_CACHE_CONTROL, runRoute } from "@/lib/api-response";
import { getKaskelasSnapshot } from "@/lib/kaskelas-repository";
import type { KaskelasSnapshot } from "@/lib/kaskelas-logic";

function sanitizeForClient(snapshot: KaskelasSnapshot) {
  // Aman untuk semua role: jangan kirim user_id/actor_id internal.
  return {
    ...snapshot,
    students: snapshot.students.map(({ id, nama, nis, aktif, tanggal_daftar }) => ({ id, nama, nis, aktif, tanggal_daftar })),
    withdrawals: snapshot.withdrawals.map(({ id, tanggal, jumlah, alasan, dibuat_oleh, created_at }) => ({ id, tanggal, jumlah, alasan, dibuat_oleh, created_at })),
  };
}

export async function GET() {
  return runRoute(async () => {
    await requireAuth();
    return sanitizeForClient(await getKaskelasSnapshot());
  }, 200, READ_CACHE_CONTROL);
}
