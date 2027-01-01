import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PUBLIC_ROUTES = [
  '/',
  '/signin',
  '/signup',
  '/reset-password',
  '/verify-email',
  '/auth/callback',
  '/kit/',
  '/pricing',
  '/tools',
  '/about',
  '/blog',
  '/terms',
  '/privacy',
];

const AUTH_ROUTES = ['/signin', '/signup', '/reset-password'];

function isPublicRoute(pathname: string) {
  return PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(route)
  );
}

// Dec 2026 redesign: twelve menu items became four. Old links (emails, push,
// bookmarks) land on the new page, keeping their query (?hook=, ?post=, ...).
const MOVED: Record<string, { to: string; set?: Record<string, string> }> = {
  '/brief': { to: '/today' },
  '/go-virall': { to: '/growth', set: { tab: 'momentum' } },
  '/smo-score': { to: '/growth', set: { tab: 'score' } },
  '/audience': { to: '/growth', set: { tab: 'audience' } },
  '/compose': { to: '/create', set: { mode: 'schedule' } },
  '/studio': { to: '/create' },
  '/studio/ideas': { to: '/create', set: { mode: 'idea' } },
  '/studio/captions': { to: '/create', set: { mode: 'caption' } },
  '/studio/scripts': { to: '/create', set: { mode: 'script' } },
  '/studio/bio': { to: '/create', set: { mode: 'bio' } },
  '/revenue': { to: '/money' },
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const moved = MOVED[pathname.replace(/\/$/, '')];
  if (moved) {
    const url = request.nextUrl.clone();
    url.pathname = moved.to;
    for (const [k, v] of Object.entries(moved.set ?? {})) url.searchParams.set(k, v);
    return NextResponse.redirect(url);
  }

  // Skip static assets and API routes
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirect authenticated users away from auth pages
  if (user && AUTH_ROUTES.some((r) => pathname.startsWith(r))) {
    const url = request.nextUrl.clone();
    // Came from a pricing "Start trial" button while signed in: straight to checkout.
    const plan = request.nextUrl.searchParams.get('plan');
    if (plan && ['creator', 'pro', 'agency'].includes(plan)) {
      const interval = request.nextUrl.searchParams.get('interval') === 'year' ? 'year' : 'month';
      url.pathname = '/settings';
      url.search = `?tab=billing&upgrade=${plan}&interval=${interval}`;
      return NextResponse.redirect(url);
    }
    url.pathname = '/today';
    url.search = '';
    return NextResponse.redirect(url);
  }

  // Redirect unauthenticated users to signin (protected routes)
  if (!user && !isPublicRoute(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = '/signin';
    url.searchParams.set('redirect', pathname);
    return NextResponse.redirect(url);
  }

  // Redirect unauthenticated users who haven't onboarded
  // (This will be checked at the page level after DB query)

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)',
  ],
};
