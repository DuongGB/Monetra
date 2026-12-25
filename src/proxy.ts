import { getSessionCookie } from 'better-auth/cookies';
import { type NextRequest, NextResponse } from 'next/server';

const AUTH_ROUTES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/two-factor'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // These handlers verify the session and return JSON errors to their clients.
  if (pathname === '/api/assistant' || pathname.startsWith('/api/mobile/v1/') || pathname.startsWith('/api/notifications/') || pathname === '/api/cron/daily-summary' || pathname === '/api/cron/auth-email' || pathname === '/monetra-push-sw.js') {
    return NextResponse.next();
  }

  const hasCookie = Boolean(getSessionCookie(request));
  const isAuthRoute = AUTH_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

  if (!hasCookie && !isAuthRoute) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!api/auth|_next/static|_next/image|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
