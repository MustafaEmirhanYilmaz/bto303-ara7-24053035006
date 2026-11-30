'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult, ActivityLog, FileItem, Folder, ItemType, PublicLink } from '@/types';
import { checkFileAccess, checkFolderAccess } from '@/lib/permissions';
import { revalidatePath } from 'next/cache';
import crypto from 'crypto';
import { getCurrentUser } from '@/lib/auth/session';
import {
  isLocalDbMode,
  localToggleStar,
  localListStarred,
  localListRecent,
  localSearch,
  localCreatePublicLink,
  localGetPublicItem,
  localRevokePublicLink,
  localCheckFolderAccess,
  localCheckFileAccess,
} from '@/lib/db/local-db';

export async function toggleStar(
  itemType: ItemType,
  itemId: string,
  isStarred: boolean
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    localToggleStar(itemType, itemId, isStarred);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/yildizlilar');
    return { success: true, message: isStarred ? 'Yıldızlılara eklendi.' : 'Yıldızlılardan kaldırıldı.' };
  }

  const supabase = await createClient();
  const table = itemType === 'folder' ? 'folders' : 'files';
  const { error } = await supabase
    .from(table)
    .update({ is_starred: isStarred, updated_at: new Date().toISOString() })
    .eq('id', itemId)
    .eq('owner_id', user.id);

  if (error) {
    return { success: false, error: `Yıldız durumu güncellenemedi: ${error.message}` };
  }

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/yildizlilar');
  return { success: true, message: isStarred ? 'Yıldızlılara eklendi.' : 'Yıldızlılardan kaldırıldı.' };
}

export async function listStarredItems(): Promise<{
  folders: Folder[];
  files: FileItem[];
  error?: string;
}> {
  const user = await getCurrentUser();
  if (!user) {
    return { folders: [], files: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    return localListStarred(user.id);
  }

  const supabase = await createClient();
  const { data: folders } = await supabase
    .from('folders')
    .select('*, owner:profiles!folders_owner_id_fkey(*)')
    .eq('owner_id', user.id)
    .eq('is_starred', true)
    .is('deleted_at', null)
    .order('name', { ascending: true });

  const { data: files } = await supabase
    .from('files')
    .select('*, owner:profiles!files_owner_id_fkey(*)')
    .eq('owner_id', user.id)
    .eq('is_starred', true)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });

  return {
    folders: folders || [],
    files: files || [],
  };
}

export async function listRecentItems(): Promise<{
  activities: (ActivityLog & { file?: FileItem; folder?: Folder })[];
  error?: string;
}> {
  const user = await getCurrentUser();
  if (!user) {
    return { activities: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    return localListRecent(user.id);
  }

  const supabase = await createClient();
  const { data: logs, error } = await supabase
    .from('activity_logs')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error || !logs) {
    return { activities: [], error: error?.message };
  }

  const seenItems = new Set<string>();
  const distinctLogs: ActivityLog[] = [];

  for (const log of logs) {
    if (!seenItems.has(log.item_id)) {
      seenItems.add(log.item_id);
      distinctLogs.push(log);
    }
  }

  const fileIds = distinctLogs.filter((l) => l.item_type === 'file').map((l) => l.item_id);
  const folderIds = distinctLogs.filter((l) => l.item_type === 'folder').map((l) => l.item_id);

  const { data: files } = await supabase
    .from('files')
    .select('*, owner:profiles!files_owner_id_fkey(*)')
    .in('id', fileIds)
    .is('deleted_at', null);

  const { data: folders } = await supabase
    .from('folders')
    .select('*, owner:profiles!folders_owner_id_fkey(*)')
    .in('id', folderIds)
    .is('deleted_at', null);

  const result = distinctLogs
    .map((log) => {
      const file = files?.find((f) => f.id === log.item_id);
      const folder = folders?.find((f) => f.id === log.item_id);
      if (!file && !folder) return null;
      return {
        ...log,
        file,
        folder,
      };
    })
    .filter(Boolean) as (ActivityLog & { file?: FileItem; folder?: Folder })[];

  return { activities: result };
}

export async function searchItems(query: string): Promise<{
  folders: Folder[];
  files: FileItem[];
  error?: string;
}> {
  const clean = query.trim();
  if (!clean) {
    return { folders: [], files: [] };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { folders: [], files: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    return localSearch(user.id, clean);
  }

  const supabase = await createClient();
  const { data: ownFolders } = await supabase
    .from('folders')
    .select('*, owner:profiles!folders_owner_id_fkey(*)')
    .eq('owner_id', user.id)
    .is('deleted_at', null)
    .ilike('name', `%${clean}%`);

  const { data: ownFiles } = await supabase
    .from('files')
    .select('*, owner:profiles!files_owner_id_fkey(*)')
    .eq('owner_id', user.id)
    .is('deleted_at', null)
    .ilike('name', `%${clean}%`);

  const { data: shares } = await supabase
    .from('shares')
    .select('item_type, item_id')
    .eq('shared_with_user_id', user.id);

  const sharedFolderIds = (shares || []).filter((s) => s.item_type === 'folder').map((s) => s.item_id);
  const sharedFileIds = (shares || []).filter((s) => s.item_type === 'file').map((s) => s.item_id);

  let sharedFolders: Folder[] = [];
  if (sharedFolderIds.length > 0) {
    const { data } = await supabase
      .from('folders')
      .select('*, owner:profiles!folders_owner_id_fkey(*)')
      .in('id', sharedFolderIds)
      .is('deleted_at', null)
      .ilike('name', `%${clean}%`);
    sharedFolders = data || [];
  }

  let sharedFiles: FileItem[] = [];
  if (sharedFileIds.length > 0) {
    const { data } = await supabase
      .from('files')
      .select('*, owner:profiles!files_owner_id_fkey(*)')
      .in('id', sharedFileIds)
      .is('deleted_at', null)
      .ilike('name', `%${clean}%`);
    sharedFiles = data || [];
  }

  const allFolders = [...(ownFolders || []), ...sharedFolders].filter(
    (f, idx, arr) => arr.findIndex((x) => x.id === f.id) === idx
  );
  const allFiles = [...(ownFiles || []), ...sharedFiles].filter(
    (f, idx, arr) => arr.findIndex((x) => x.id === f.id) === idx
  );

  return {
    folders: allFolders,
    files: allFiles,
  };
}

export async function createPublicLink(
  itemType: ItemType,
  itemId: string,
  expiresInHours = 72
): Promise<ActionResult<PublicLink & { publicUrl: string }>> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  if (isLocalDbMode()) {
    if (itemType === 'folder') {
      const check = localCheckFolderAccess(itemId, user.id, 'owner');
      if (!check.isOwner) return { success: false, error: 'Yalnızca sahip bağlantı paylaşımı oluşturabilir.' };
    } else {
      const check = localCheckFileAccess(itemId, user.id, 'owner');
      if (!check.isOwner) return { success: false, error: 'Yalnızca sahip bağlantı paylaşımı oluşturabilir.' };
    }

    const link = localCreatePublicLink(user.id, itemType, itemId, expiresInHours);
    return {
      success: true,
      message: 'Genel paylaşım bağlantısı oluşturuldu (Salt okunur).',
      data: { ...link, publicUrl: `${appUrl}/share/${link.token}` },
    };
  }

  const supabase = await createClient();
  if (itemType === 'folder') {
    const perm = await checkFolderAccess(supabase, itemId, user.id, 'owner');
    if (!perm.isOwner) return { success: false, error: 'Yalnızca sahip bağlantı paylaşımı oluşturabilir.' };
  } else {
    const perm = await checkFileAccess(supabase, itemId, user.id, 'owner');
    if (!perm.isOwner) return { success: false, error: 'Yalnızca sahip bağlantı paylaşımı oluşturabilir.' };
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000).toISOString();

  const { data: link, error } = await supabase
    .from('public_links')
    .insert({
      token,
      item_type: itemType,
      item_id: itemId,
      owner_id: user.id,
      expires_at: expiresAt,
      is_active: true,
      created_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error || !link) {
    return { success: false, error: `Bağlantı oluşturulamadı: ${error?.message}` };
  }

  const publicUrl = `${appUrl}/share/${token}`;

  return {
    success: true,
    message: 'Genel paylaşım bağlantısı oluşturuldu (Salt okunur).',
    data: { ...link, publicUrl },
  };
}

export async function revokePublicLink(linkId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    localRevokePublicLink(linkId, user.id);
    return { success: true, message: 'Paylaşım bağlantısı iptal edildi. Erişim anında durduruldu.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('public_links')
    .update({ is_active: false })
    .eq('id', linkId)
    .eq('owner_id', user.id);

  if (error) {
    return { success: false, error: `Bağlantı iptal edilemedi: ${error.message}` };
  }

  return { success: true, message: 'Paylaşım bağlantısı iptal edildi. Erişim anında durduruldu.' };
}

export async function getPublicItem(token: string): Promise<{
  link: PublicLink | null;
  file?: FileItem;
  folder?: Folder;
  subfolders?: Folder[];
  files?: FileItem[];
  previewUrl?: string;
  downloadUrl?: string;
  error?: string;
}> {
  if (isLocalDbMode()) {
    return localGetPublicItem(token);
  }

  const supabase = await createClient();
  const { data: link, error } = await supabase
    .from('public_links')
    .select('*')
    .eq('token', token)
    .eq('is_active', true)
    .single();

  if (error || !link) {
    return { link: null, error: 'Bu paylaşım bağlantısı geçersiz, süresi dolmuş veya kaldırılmış.' };
  }

  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return { link: null, error: 'Bu paylaşım bağlantısının geçerlilik süresi dolmuştur.' };
  }

  if (link.item_type === 'file') {
    const { data: file } = await supabase
      .from('files')
      .select('*, owner:profiles!files_owner_id_fkey(*)')
      .eq('id', link.item_id)
      .is('deleted_at', null)
      .single();

    if (!file) {
      return { link: null, error: 'Paylaşılan dosya bulunamadı veya silinmiş.' };
    }

    const { data: previewData } = await supabase.storage
      .from('mini-drive-files')
      .createSignedUrl(file.storage_path, 600);

    const { data: downloadData } = await supabase.storage
      .from('mini-drive-files')
      .createSignedUrl(file.storage_path, 600, {
        download: file.original_name || file.name,
      });

    return {
      link,
      file,
      previewUrl: previewData?.signedUrl || undefined,
      downloadUrl: downloadData?.signedUrl || undefined,
    };
  } else {
    const { data: folder } = await supabase
      .from('folders')
      .select('*, owner:profiles!folders_owner_id_fkey(*)')
      .eq('id', link.item_id)
      .is('deleted_at', null)
      .single();

    if (!folder) {
      return { link: null, error: 'Paylaşılan klasör bulunamadı veya silinmiş.' };
    }

    const { data: subfolders } = await supabase
      .from('folders')
      .select('*, owner:profiles!folders_owner_id_fkey(*)')
      .eq('parent_id', folder.id)
      .is('deleted_at', null);

    const { data: files } = await supabase
      .from('files')
      .select('*, owner:profiles!files_owner_id_fkey(*)')
      .eq('folder_id', folder.id)
      .is('deleted_at', null);

    return {
      link,
      folder,
      subfolders: subfolders || [],
      files: files || [],
    };
  }
}
