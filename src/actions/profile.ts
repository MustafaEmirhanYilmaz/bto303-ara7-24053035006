'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { ActionResult, Profile, StorageQuota } from '@/types';
import { formatBytes } from '@/lib/utils/format';
import { TOTAL_QUOTA_BYTES } from '@/lib/validation/file';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export async function getProfile(): Promise<Profile | null> {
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

  // Fallback to auth metadata if profile row missing
  return {
    id: user.id,
    full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Kullanıcı',
    email: user.email || '',
    created_at: user.created_at || new Date().toISOString(),
    updated_at: user.updated_at || new Date().toISOString(),
  };
}

export async function updateProfile(fullName: string): Promise<ActionResult<Profile>> {
  const name = fullName.trim();
  if (!name) {
    return { success: false, error: 'Ad Soyad alanı boş bırakılamaz.' };
  }
  if (name.length < 2 || name.length > 100) {
    return { success: false, error: 'Ad Soyad 2 ile 100 karakter arasında olmalıdır.' };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: name,
      updated_at: new Date().toISOString(),
    })
    .eq('id', user.id)
    .select()
    .single();

  if (error) {
    return { success: false, error: `Profil güncellenemedi: ${error.message}` };
  }

  // Also update auth user metadata
  await supabase.auth.updateUser({
    data: { full_name: name },
  });

  revalidatePath('/dashboard/profil');
  revalidatePath('/dashboard');
  return { success: true, message: 'Profil başarıyla güncellendi.', data };
}

export async function getStorageQuota(userId?: string): Promise<StorageQuota> {
  const supabase = await createClient();
  let targetId = userId;

  if (!targetId) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return {
        usedBytes: 0,
        totalBytes: TOTAL_QUOTA_BYTES,
        usedFormatted: '0 B',
        totalFormatted: '20 MB',
        percentage: 0,
        remainingBytes: TOTAL_QUOTA_BYTES,
        isFull: false,
      };
    }
    targetId = user.id;
  }

  // Calculate sum of file sizes owned by the user (including in trash as per specs)
  const { data: files } = await supabase
    .from('files')
    .select('size')
    .eq('owner_id', targetId);

  const usedBytes = (files || []).reduce((acc, curr) => acc + (Number(curr.size) || 0), 0);
  const remainingBytes = Math.max(0, TOTAL_QUOTA_BYTES - usedBytes);
  const percentage = Math.min(100, Math.round((usedBytes / TOTAL_QUOTA_BYTES) * 100));

  return {
    usedBytes,
    totalBytes: TOTAL_QUOTA_BYTES,
    usedFormatted: formatBytes(usedBytes),
    totalFormatted: formatBytes(TOTAL_QUOTA_BYTES),
    percentage,
    remainingBytes,
    isFull: usedBytes >= TOTAL_QUOTA_BYTES,
  };
}

export async function deleteAccount(): Promise<ActionResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  const userId = user.id;

  try {
    const admin = createAdminClient();

    // 1. Find all files owned by user to remove from Storage
    const { data: userFiles } = await admin
      .from('files')
      .select('storage_path')
      .eq('owner_id', userId);

    if (userFiles && userFiles.length > 0) {
      const paths = userFiles.map((f) => f.storage_path).filter(Boolean);
      if (paths.length > 0) {
        await admin.storage.from('mini-drive-files').remove(paths);
      }
    }

    // 2. Cascade delete database records
    await admin.from('shares').delete().or(`owner_id.eq.${userId},shared_with_user_id.eq.${userId}`);
    await admin.from('public_links').delete().eq('owner_id', userId);
    await admin.from('activity_logs').delete().eq('user_id', userId);
    await admin.from('files').delete().eq('owner_id', userId);
    await admin.from('folders').delete().eq('owner_id', userId);
    await admin.from('profiles').delete().eq('id', userId);

    // 3. Delete user from Supabase Auth
    const { error: deleteUserError } = await admin.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      console.error('Failed to delete auth user:', deleteUserError);
    }

    // 4. Sign out
    await supabase.auth.signOut();
  } catch (err) {
    return {
      success: false,
      error: `Hesap silinirken bir hata oluştu: ${(err as Error).message}`,
    };
  }

  revalidatePath('/', 'layout');
  redirect('/giris');
}
