'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult, FileItem, Folder, ItemType, Share, SharePermission } from '@/types';
import { checkFileAccess, checkFolderAccess } from '@/lib/permissions';
import { revalidatePath } from 'next/cache';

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

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  // 1. Prevent sharing with self
  if (user.email?.toLowerCase() === cleanEmail) {
    return { success: false, error: 'Bir öğeyi kendi hesabınızla paylaşamazsınız.' };
  }

  // 2. Check that the current user is strictly the OWNER of the item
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

  // 3. Find recipient profile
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

  // 4. Upsert share record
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

  // 5. Log activity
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { shares: [], error: 'Oturum açmanız gerekiyor.' };
  }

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  const { data: share } = await supabase
    .from('shares')
    .select('owner_id, shared_with_user_id')
    .eq('id', shareId)
    .single();

  if (!share) {
    return { success: false, error: 'Paylaşım kaydı bulunamadı.' };
  }

  // Only owner or the recipient can delete the share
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { folders: [], files: [], error: 'Oturum açmanız gerekiyor.' };
  }

  // 1. Fetch all shares where current user is shared_with_user_id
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

  // Fetch folder details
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

  // Fetch file details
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
