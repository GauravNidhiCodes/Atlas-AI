import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const publicPaths = ["/login", "/register"];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionToken = request.cookies.get("atlas_session")?.value;

  const isPublicPath = publicPaths.some((p) => pathname.startsWith(p));
  const isApiPath = pathname.startsWith("/api");
  const isStaticPath =
    pathname.startsWith("/_next") || pathname.includes(".");

  if (isStaticPath || isApiPath) {
    return NextResponse.next();
  }

  if (!sessionToken && !isPublicPath) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // Do not redirect away from /login based on cookie presence alone.
  // Stale or invalid cookies are cleared by the auth API; the dashboard
  // layout validates the session against the database.

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
