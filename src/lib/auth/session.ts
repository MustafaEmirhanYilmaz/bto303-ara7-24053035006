import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { isLocalDbMode, localGetProfile } from '@/lib/db/local-db';
import { Profile } from '@/types';

export const SESSION_COOKIE_NAME = 'mini_drive_session';

export async function getCurrentUser(): Promise<Profile | null> {
  if (isLocalDbMode()) {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME);
    if (!sessionCookie || !sessionCookie.value) return null;
    return localGetProfile(sessionCookie.value);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profile) return profile;

  return {
    id: user.id,
    full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Kullanıcı',
    email: user.email || '',
    created_at: user.created_at || new Date().toISOString(),
    updated_at: user.updated_at || new Date().toISOString(),
  };
}

export async function setLocalSession(userId: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, userId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export async function clearLocalSession() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}
