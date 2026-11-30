import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const pathname = request.nextUrl.pathname;

  // Check local session cookie first
  const localSession = request.cookies.get('mini_drive_session')?.value;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const isLocalMode = !supabaseUrl || supabaseUrl.includes('placeholder');

  let hasUser = Boolean(localSession);

  if (!isLocalMode && supabaseUrl && supabaseKey) {
    try {
      const supabase = createServerClient(supabaseUrl, supabaseKey, {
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

      if (user) {
        hasUser = true;
      }
    } catch {
      // Supabase connection error fallback
    }
  }

  // Root redirect
  if (pathname === '/') {
    if (hasUser) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    } else {
      return NextResponse.redirect(new URL('/giris', request.url));
    }
  }

  // Auth pages (/giris, /kayit)
  if (pathname === '/giris' || pathname === '/kayit') {
    if (hasUser) {
      return NextResponse.redirect(new URL('/dashboard', request.url));
    }
  }

  // Protected pages (/dashboard and subroutes)
  if (pathname.startsWith('/dashboard')) {
    if (!hasUser) {
      const url = new URL('/giris', request.url);
      url.searchParams.set('redirect', pathname);
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
