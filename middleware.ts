import { NextRequest, NextResponse } from "next/server";
import { detectLocaleFromRequestHeaders, LOCALE_COOKIE, normalizeLocale } from "@/lib/i18n/locale";

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  const existingCookie = normalizeLocale(request.cookies.get(LOCALE_COOKIE)?.value);
  if (!existingCookie) {
    const detected = detectLocaleFromRequestHeaders(request.headers);
    response.cookies.set(LOCALE_COOKIE, detected, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
    });
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

