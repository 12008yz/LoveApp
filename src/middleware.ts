import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

const publicPaths = ["/", "/login", "/register"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/cron") ||
    pathname.startsWith("/uploads") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/art") ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/sw.js" ||
    pathname === "/api/push/vapid"
  ) {
    return NextResponse.next();
  }

  // Auth.js uses `__Secure-*` on HTTPS and a bare cookie on HTTP.
  // Prefer the likely variant first; fall back so proxy/local mismatches still work.
  const secret = process.env.AUTH_SECRET;
  const secureCookie =
    req.headers.get("x-forwarded-proto") === "https" || req.nextUrl.protocol === "https:";
  let token = await getToken({ req, secret, secureCookie });
  if (!token) {
    token = await getToken({ req, secret, secureCookie: !secureCookie });
  }

  const isDevGallery =
    process.env.NODE_ENV !== "production" && pathname.startsWith("/dev/");

  const isPublic =
    publicPaths.includes(pathname) ||
    pathname.startsWith("/join/") ||
    isDevGallery;

  if (!token && !isPublic) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (token && (pathname === "/login" || pathname === "/register")) {
    const next = req.nextUrl.searchParams.get("next");
    const safe =
      next && next.startsWith("/") && !next.startsWith("//") ? next : "/home";
    const url = req.nextUrl.clone();
    url.pathname = safe;
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
