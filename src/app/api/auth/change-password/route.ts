import { sheets } from "@/lib/apps-script";
import { readJson, runRoute, str } from "@/lib/api-response";
import { createSessionToken, hashPassword, requireAuth, setSessionCookie } from "@/lib/auth";

export async function POST(req: Request) {
  return runRoute(async () => {
    const session = await requireAuth({ allowMustChangePassword: true });
    const body = await readJson(req);
    const password = str(body.password);
    const confirmPassword = str(body.confirmPassword);

    if (password.length < 8) throw new Error("Password minimal 8 karakter");
    if (password !== confirmPassword) throw new Error("Konfirmasi password tidak sama");

    const { hash, salt } = await hashPassword(password);
    await sheets.setUserPassword(session.sub, hash, salt, session.sub);

    const token = await createSessionToken({
      sub: session.sub,
      role: session.role,
      email: session.email,
      mustChangePassword: false,
    });
    await setSessionCookie(token);
    return { changed: true };
  });
}
