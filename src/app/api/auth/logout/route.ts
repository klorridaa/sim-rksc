import { runRoute } from "@/lib/api-response";
import { clearSessionCookie } from "@/lib/auth";

export async function POST() {
  return runRoute(async () => {
    await clearSessionCookie();
    return { loggedOut: true };
  });
}
