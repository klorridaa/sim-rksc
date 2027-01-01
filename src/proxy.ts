import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { safeNextPath } from "@/lib/safe-next";

// Next.js 16: file convention `middleware.ts` deprecated -> `proxy.ts`.
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  let session;
  try {
    session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  } catch {
    return NextResponse.redirect(new URL("/login?error=config", request.url));
  }

  if (!session) {
    const url = new URL("/login", request.url);
    // `path` berasal dari request.nextUrl.pathname (server-controlled), bukan query user.
    // Tetap divalidasi defense-in-depth; sisi login/client WAJIB validasi karena `next` user-controlled.
    url.searchParams.set("next", safeNextPath(path));
    return NextResponse.redirect(url);
  }

  if (session.mustChangePassword && path !== "/force-password-change") {
    return NextResponse.redirect(new URL("/force-password-change", request.url));
  }
  if (!session.mustChangePassword && path === "/force-password-change") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (path.startsWith("/admin") && session.role !== "admin") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/riwayat/:path*", "/anggota/:path*", "/admin/:path*", "/force-password-change"],
};
