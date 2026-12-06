import createMiddleware from "next-intl/middleware";
import { type NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const intlMiddleware = createMiddleware(routing);

const PROTECTED_PREFIXES = ["/profile"];
const AUTH_GUEST_ONLY_PATHS = ["/login", "/register", "/forgot-password"];

function extractLocaleAndPath(pathname: string): {
  locale: string;
  normalizedPath: string;
} {
  const segments = pathname.split("/").filter(Boolean);
  const firstSegment = segments[0];

  if (
    firstSegment &&
    routing.locales.includes(firstSegment as (typeof routing.locales)[number])
  ) {
    const rest = segments.slice(1).join("/");
    return {
      locale: firstSegment,
      normalizedPath: rest ? `/${rest}` : "/",
    };
  }

  return {
    locale: routing.defaultLocale,
    normalizedPath: pathname || "/",
  };
}

function hasValidAccessToken(token: string | undefined): boolean {
  if (!token) return false;

  try {
    const payload = token.split(".")[1];
    if (!payload) return false;

    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "="
    );
    const json = atob(padded);
    const claims = JSON.parse(json) as { exp?: number };

    if (typeof claims.exp !== "number") {
      return true;
    }

    return claims.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const { locale, normalizedPath } = extractLocaleAndPath(pathname);

  const token = request.cookies.get("access_token")?.value;
  const isAuthenticated = hasValidAccessToken(token);

  const isProtectedRoute = PROTECTED_PREFIXES.some(
    (prefix) =>
      normalizedPath === prefix || normalizedPath.startsWith(`${prefix}/`)
  );

  if (isProtectedRoute && !isAuthenticated) {
    return NextResponse.redirect(new URL(`/${locale}/login`, request.url));
  }

  const isGuestOnlyRoute = AUTH_GUEST_ONLY_PATHS.some(
    (path) => normalizedPath === path || normalizedPath.startsWith(`${path}/`)
  );

  if (isGuestOnlyRoute && isAuthenticated) {
    return NextResponse.redirect(new URL(`/${locale}`, request.url));
  }

  return intlMiddleware(request);
}

export const config = {
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
