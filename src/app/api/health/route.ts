import { getDb } from "@/lib/firestore";
import { apiOk } from "@/lib/api-response";

export async function GET() {
  try {
    // Cek koneksi Firestore ringan (read doc settings/app atau list limit 1).
    const db = getDb();
    await db.collection("settings").doc("app").get();
    return apiOk({ status: "ok", firestore: "ok", ts: new Date().toISOString() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    return Response.json({ ok: false, error: "health check gagal", detail: message }, { status: 503 });
  }
}
