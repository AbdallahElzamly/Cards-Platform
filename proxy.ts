import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { getServerSupabaseEnv } from '@/lib/env';
import { hasMerchantLoyaltyRole } from '@/lib/loyalty-auth';

/**
 * Next.js 16 Proxy convention (replaces deprecated middleware.ts).
 * Refreshes Supabase SSR auth cookies and enforces role-based route protection on
 * /dashboard/loyalty/* before rendering page components.
 */
export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const env = getServerSupabaseEnv();
  if (!env.isAuthConfigured) {
    return supabaseResponse;
  }

  const supabase = createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  if (pathname === '/dashboard/loyalty' || pathname.startsWith('/dashboard/loyalty/')) {
    if (!user) {
      const loginUrl = new URL('/auth/login', request.url);
      loginUrl.searchParams.set('redirect', `${pathname}${request.nextUrl.search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (!hasMerchantLoyaltyRole(user)) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/activate/:path*',
    '/org/:path*',
    '/auth/:path*',
  ],
};
