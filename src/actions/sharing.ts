'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult, FileItem, Folder, ItemType, Share, SharePermission } from '@/types';
import { checkFileAccess, checkFolderAccess } from '@/lib/permissions';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import {
  isLocalDbMode,
  localShareItem,
  localListSharesForItem,
  localUpdateSharePermission,
  localRemoveShare,
  localListSharedWithMe,
  localCheckFolderAccess,
  localCheckFileAccess,
  localLogActivity,
} from '@/lib/db/local-db';

export async function shareItem(
  itemType: ItemType,
  itemId: string,
  targetEmail: string,
  permission: SharePermission
): Promise<ActionResult<Share>> {
  const cleanEmail = targetEmail.trim().toLowerCase();
  if (!cleanEmail) {
    return { success: false, error: 'Lütfen paylaşılacak kullanıcının e-posta adresini girin.' };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (user.email.toLowerCase() === cleanEmail) {
    return { success: false, error: 'Bir öğeyi kendi hesabınızla paylaşamazsınız.' };
  }

  if (isLocalDbMode()) {
    try {
      if (itemType === 'folder') {
        const check = localCheckFolderAccess(itemId, user.id, 'owner');
        if (!check.isOwner) return { success: false, error: 'Yalnızca klasör sahibi paylaşabilir.' };
      } else {
        const check = localCheckFileAccess(itemId, user.id, 'owner');
        if (!check.isOwner) return { success: false, error: 'Yalnızca dosya sahibi paylaşabilir.' };
      }

      const share = localShareItem(user.id, itemType, itemId, cleanEmail, permission);
      localLogActivity(user.id, `share_${itemType}`, itemType, itemId);
      revalidatePath('/dashboard');
      revalidatePath('/dashboard/paylasilanlar');
      return { success: true, message: `Öğe başarıyla ${cleanEmail} ile paylaşıldı.`, data: share };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  const supabase = await createClient();
  if (itemType === 'folder') {
    const permCheck = await checkFolderAccess(supabase, itemId, user.id, 'owner');
    if (!permCheck.allowed || !permCheck.isOwner) {
      return { success: false, error: 'Yalnızca klasörün sahibi paylaşım yapabilir.' };
    }
  } else {
    const permCheck = await checkFileAccess(supabase, itemId, user.id, 'owner');
    if (!permCheck.allowed || !permCheck.isOwner) {
      return { success: false, error: 'Yalnızca dosyanın sahibi paylaşım yapabilir.' };
    }
  }

  const { data: recipient, error: recError } = await supabase
    .from('profiles')
    .select('id, email, full_name')
    .eq('email', cleanEmail)
    .maybeSingle();

  if (recError || !recipient) {
    return {
      success: false,
      error: `"${cleanEmail}" e-posta adresine sahip bir kullanıcı bulunamadı.`,
    };
  }

  const { data: share, error: shareError } = await supabase
    .from('shares')
    .upsert(
      {
        owner_id: user.id,
        shared_with_user_id: recipient.id,
        item_type: itemType,
        item_id: itemId,
        permission: permission,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'shared_with_user_id,item_type,item_id',
      }
    )
    .select()
    .single();

  if (shareError || !share) {
    return {
      success: false,
      error: `Paylaşım işlemi başarısız oldu: ${shareError?.message || 'Bilinmeyen hata'}`,
    };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: `share_${itemType}`,
    item_type: itemType,
    item_id: itemId,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/paylasilanlar');
  return { success: true, message: `Öğe başarıyla ${recipient.full_name} (${recipient.email}) ile paylaşıldı.`, data: share };
}

export async function listSharesForItem(
  itemType: ItemType,
  itemId: string
): Promise<{ shares: Share[]; error?: string }> {
  const user = await getCurrentUser();
  if (!user) {
    return { shares: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    return { shares: localListSharesForItem(itemType, itemId) };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('shares')
    .select('*, shared_with:profiles!shares_shared_with_user_id_fkey(*)')
    .eq('item_type', itemType)
    .eq('item_id', itemId);

  if (error) {
    return { shares: [], error: error.message };
  }

  return { shares: data || [] };
}

export async function updateSharePermission(
  shareId: string,
  newPermission: SharePermission
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    localUpdateSharePermission(shareId, newPermission);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/paylasilanlar');
    return { success: true, message: 'Paylaşım yetkisi başarıyla güncellendi.' };
  }

  const supabase = await createClient();
  const { data: share } = await supabase
    .from('shares')
    .select('owner_id')
    .eq('id', shareId)
    .single();

  if (!share || share.owner_id !== user.id) {
    return { success: false, error: 'Paylaşım iznini yalnızca öğe sahibi değiştirebilir.' };
  }

  const { error } = await supabase
    .from('shares')
    .update({
      permission: newPermission,
      updated_at: new Date().toISOString(),
    })
    .eq('id', shareId);

  if (error) {
    return { success: false, error: `İzin güncellenemedi: ${error.message}` };
  }

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/paylasilanlar');
  return { success: true, message: 'Paylaşım yetkisi başarıyla güncellendi.' };
}

export async function removeShare(shareId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    localRemoveShare(shareId);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/paylasilanlar');
    return { success: true, message: 'Paylaşım erişimi anında kaldırıldı.' };
  }

  const supabase = await createClient();
  const { data: share } = await supabase
    .from('shares')
    .select('owner_id, shared_with_user_id')
    .eq('id', shareId)
    .single();

  if (!share) {
    return { success: false, error: 'Paylaşım kaydı bulunamadı.' };
  }

  if (share.owner_id !== user.id && share.shared_with_user_id !== user.id) {
    return { success: false, error: 'Bu paylaşımı kaldırma yetkiniz yok.' };
  }

  const { error } = await supabase.from('shares').delete().eq('id', shareId);
  if (error) {
    return { success: false, error: `Paylaşım kaldırılamadı: ${error.message}` };
  }

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/paylasilanlar');
  return { success: true, message: 'Paylaşım erişimi anında kaldırıldı.' };
}

export interface SharedWithMeResult {
  folders: Array<Folder & { shareInfo: Share }>;
  files: Array<FileItem & { shareInfo: Share }>;
  error?: string;
}

export async function listSharedWithMe(): Promise<SharedWithMeResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { folders: [], files: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    return localListSharedWithMe(user.id);
  }

  const supabase = await createClient();
  const { data: shares, error } = await supabase
    .from('shares')
    .select('*, owner:profiles!shares_owner_id_fkey(*)')
    .eq('shared_with_user_id', user.id);

  if (error || !shares) {
    return { folders: [], files: [], error: error?.message };
  }

  const folderShares = shares.filter((s) => s.item_type === 'folder');
  const fileShares = shares.filter((s) => s.item_type === 'file');

  const sharedFolders: Array<Folder & { shareInfo: Share }> = [];
  const sharedFiles: Array<FileItem & { shareInfo: Share }> = [];

  if (folderShares.length > 0) {
    const folderIds = folderShares.map((s) => s.item_id);
    const { data: folders } = await supabase
      .from('folders')
      .select('*, owner:profiles!folders_owner_id_fkey(*)')
      .in('id', folderIds)
      .is('deleted_at', null);

    if (folders) {
      for (const folder of folders) {
        const share = folderShares.find((s) => s.item_id === folder.id);
        if (share) {
          sharedFolders.push({ ...folder, shareInfo: share });
        }
      }
    }
  }

  if (fileShares.length > 0) {
    const fileIds = fileShares.map((s) => s.item_id);
    const { data: files } = await supabase
      .from('files')
      .select('*, owner:profiles!files_owner_id_fkey(*)')
      .in('id', fileIds)
      .is('deleted_at', null);

    if (files) {
      for (const file of files) {
        const share = fileShares.find((s) => s.item_id === file.id);
        if (share) {
          sharedFiles.push({ ...file, shareInfo: share });
        }
      }
    }
  }

  return {
    folders: sharedFolders,
    files: sharedFiles,
  };
}
