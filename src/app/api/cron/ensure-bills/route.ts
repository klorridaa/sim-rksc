import { NextRequest } from "next/server";
import { repository } from "@/lib/repository";
import { apiErr, apiOk } from "@/lib/api-response";

export async function GET(req: NextRequest) {
  try {
    const secret = process.env.CRON_SECRET?.trim();
    const auth = req.headers.get("authorization") ?? "";
    const headerSecret = req.headers.get("x-cron-secret") ?? "";

    if (secret) {
      const ok = auth === `Bearer ${secret}` || headerSecret === secret;
      if (!ok) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }

    const result = await repository.ensureCurrentPeriodBills("cron");
    return apiOk({ cron: "ensure-bills", ...result });
  } catch (error) {
    return apiErr(error);
  }
}
