import { NextResponse } from "next/server";

import { sheets } from "@/lib/apps-script";
import { getPeriodeKodeIni, isStartOfPeriodeWIB } from "@/lib/period";

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = req.headers.get("authorization");
  return auth === `Bearer ${secret}`;
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const settings = await sheets.getAdminSettings();
  const periodeTagihan = settings.periode_tagihan === "bulanan" ? "bulanan" : "mingguan";

  if (!isStartOfPeriodeWIB(periodeTagihan, now)) {
    console.log("[cron/generate-bills] skip: bukan awal periode", { periodeTagihan, now: now.toISOString() });
    return NextResponse.json({ ok: true, skipped: true, reason: "bukan_awal_periode", periodeTagihan });
  }

  const periode = getPeriodeKodeIni(periodeTagihan, now);
  const result = await sheets.generateBills(periode, "cron");

  console.log("[cron/generate-bills] done", { periodeTagihan, periode, created: result.created, now: now.toISOString() });
  return NextResponse.json({ ok: true, skipped: false, periodeTagihan, ...result });
}
