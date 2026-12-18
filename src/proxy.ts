import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE_NAME } from "@/server/auth/demo-cookie";

const PUBLIC_PREFIXES = [
  "/login",
  "/api/auth",
  "/api/session",
  "/api/demo/session",
  "/_next",
  "/favicon.ico",
];

function hasSessionCookie(request: NextRequest): boolean {
  const allCookies = request.cookies.getAll();
  const hasNeonCookie = allCookies.some(
    (c) =>
      c.value.length > 0 &&
      (c.name.includes("neon-auth") || c.name.includes("better-auth"))
  );

  if (hasNeonCookie) return true;

  const isDemoAllowed =
    process.env.NODE_ENV !== "production" && process.env.KONNEXY_DEMO_MODE === "true";
  if (isDemoAllowed) {
    const demoCookie = request.cookies.get(DEMO_COOKIE_NAME)?.value;
    if (demoCookie && demoCookie.length > 0) return true;
  }

  return false;
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return NextResponse.next();
  }

  // API routes handle auth and return structured 401 JSON responses themselves
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  if (!hasSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
