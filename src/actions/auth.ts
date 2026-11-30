'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult } from '@/types';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  isLocalDbMode,
  localAuthenticate,
  localRegister,
} from '@/lib/db/local-db';
import { setLocalSession, clearLocalSession } from '@/lib/auth/session';

export async function loginUser(prevState: unknown, formData: FormData): Promise<ActionResult> {
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;

  if (!email || !password) {
    return { success: false, error: 'E-posta ve şifre zorunludur.' };
  }

  // Local SQLite Mode
  if (isLocalDbMode()) {
    const user = localAuthenticate(email, password);
    if (!user) {
      return { success: false, error: 'E-posta adresi veya şifre hatalı.' };
    }
    await setLocalSession(user.id);
    revalidatePath('/', 'layout');
    redirect('/dashboard');
  }

  // Remote Supabase Mode
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      success: false,
      error: error.message.includes('Invalid login credentials')
        ? 'E-posta adresi veya şifre hatalı.'
        : `Giriş yapılamadı: ${error.message}`,
    };
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export async function registerUser(prevState: unknown, formData: FormData): Promise<ActionResult> {
  const fullName = (formData.get('fullName') as string)?.trim();
  const email = (formData.get('email') as string)?.trim().toLowerCase();
  const password = formData.get('password') as string;
  const passwordConfirm = formData.get('passwordConfirm') as string;

  if (!fullName) {
    return { success: false, error: 'Ad Soyad alanı boş bırakılamaz.' };
  }

  if (fullName.length < 2 || fullName.length > 100) {
    return { success: false, error: 'Ad Soyad 2 ile 100 karakter arasında olmalıdır.' };
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { success: false, error: 'Geçerli bir e-posta adresi giriniz.' };
  }

  if (!password || password.length < 6) {
    return { success: false, error: 'Şifre en az 6 karakter olmalıdır.' };
  }

  if (password !== passwordConfirm) {
    return { success: false, error: 'Şifreler birbiriyle eşleşmiyor.' };
  }

  // Local SQLite Mode
  if (isLocalDbMode()) {
    try {
      const user = localRegister(email, password, fullName);
      await setLocalSession(user.id);
      revalidatePath('/', 'layout');
      redirect('/dashboard');
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  // Remote Supabase Mode
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
      },
    },
  });

  if (error) {
    if (error.message.includes('User already registered') || error.message.includes('already exists')) {
      return { success: false, error: 'Bu e-posta adresi ile kayıtlı bir hesap zaten var.' };
    }
    return { success: false, error: `Kayıt başarısız: ${error.message}` };
  }

  if (data.user) {
    await supabase.from('profiles').upsert({
      id: data.user.id,
      full_name: fullName,
      email: email,
      updated_at: new Date().toISOString(),
    });
  }

  revalidatePath('/', 'layout');
  redirect('/dashboard');
}

export async function logoutUser(): Promise<void> {
  await clearLocalSession();

  if (!isLocalDbMode()) {
    try {
      const supabase = await createClient();
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
  }

  revalidatePath('/', 'layout');
  redirect('/giris');
}
