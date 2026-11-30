import { SupabaseClient } from '@supabase/supabase-js';

export type RequiredPermission = 'viewer' | 'editor' | 'owner';

export interface AccessCheckResult {
  allowed: boolean;
  isOwner: boolean;
  permission: 'owner' | 'editor' | 'viewer' | null;
  error?: string;
}

/**
 * Central server-side permission check for Folders
 * Evaluates ownership, direct shares, and recursive ancestor folder shares.
 */
export async function checkFolderAccess(
  supabase: SupabaseClient,
  folderId: string | null,
  userId: string,
  required: RequiredPermission = 'viewer'
): Promise<AccessCheckResult> {
  // If target is root (null), only the owner can operate on their own root space
  if (!folderId) {
    return {
      allowed: true,
      isOwner: true,
      permission: 'owner',
    };
  }

  // 1. Fetch the folder
  const { data: folder, error } = await supabase
    .from('folders')
    .select('id, owner_id, parent_id, deleted_at')
    .eq('id', folderId)
    .single();

  if (error || !folder) {
    return { allowed: false, isOwner: false, permission: null, error: 'Klasör bulunamadı.' };
  }

  // If deleted, only owner can see in trash
  if (folder.deleted_at && folder.owner_id !== userId) {
    return { allowed: false, isOwner: false, permission: null, error: 'Klasör silinmiş veya erişilemez.' };
  }

  // 2. Is current user the owner?
  if (folder.owner_id === userId) {
    return { allowed: true, isOwner: true, permission: 'owner' };
  }

  // If owner permission is explicitly required (e.g. for delete, trash, sharing management)
  if (required === 'owner') {
    return {
      allowed: false,
      isOwner: false,
      permission: null,
      error: 'Bu işlem yalnızca klasör sahibi tarafından gerçekleştirilebilir.',
    };
  }

  // 3. Traverse hierarchy upwards to check direct or inherited shares
  let currFolderId: string | null = folder.id;
  let highestPerm: 'editor' | 'viewer' | null = null;
  let depth = 0;

  while (currFolderId && depth < 20) {
    const { data: share } = await supabase
      .from('shares')
      .select('permission')
      .eq('item_type', 'folder')
      .eq('item_id', currFolderId)
      .eq('shared_with_user_id', userId)
      .maybeSingle();

    if (share) {
      if (share.permission === 'editor') {
        highestPerm = 'editor';
        break; // editor is the highest non-owner permission
      } else if (share.permission === 'viewer' && !highestPerm) {
        highestPerm = 'viewer';
      }
    }

    // Move to parent
    const { data: parent } = await supabase
      .from('folders')
      .select('parent_id')
      .eq('id', currFolderId)
      .single();

    currFolderId = parent?.parent_id || null;
    depth++;
  }

  if (!highestPerm) {
    return { allowed: false, isOwner: false, permission: null, error: 'Bu klasöre erişim izniniz yok.' };
  }

  if (required === 'editor' && highestPerm !== 'editor') {
    return {
      allowed: false,
      isOwner: false,
      permission: highestPerm,
      error: 'Bu işlem için düzenleyici (editor) yetkisi gerekmektedir.',
    };
  }

  return {
    allowed: true,
    isOwner: false,
    permission: highestPerm,
  };
}

/**
 * Central server-side permission check for Files
 * Evaluates ownership, direct file share, and recursive parent folder shares.
 */
export async function checkFileAccess(
  supabase: SupabaseClient,
  fileId: string,
  userId: string,
  required: RequiredPermission = 'viewer'
): Promise<AccessCheckResult> {
  // 1. Fetch file record
  const { data: file, error } = await supabase
    .from('files')
    .select('id, owner_id, folder_id, deleted_at')
    .eq('id', fileId)
    .single();

  if (error || !file) {
    return { allowed: false, isOwner: false, permission: null, error: 'Dosya bulunamadı.' };
  }

  // If deleted, only owner can view in trash
  if (file.deleted_at && file.owner_id !== userId) {
    return { allowed: false, isOwner: false, permission: null, error: 'Dosya silinmiş veya erişilemez.' };
  }

  // 2. Is owner?
  if (file.owner_id === userId) {
    return { allowed: true, isOwner: true, permission: 'owner' };
  }

  // If owner permission is explicitly required (e.g. delete, trash, share management)
  if (required === 'owner') {
    return {
      allowed: false,
      isOwner: false,
      permission: null,
      error: 'Bu işlem yalnızca dosya sahibi tarafından gerçekleştirilebilir.',
    };
  }

  // 3. Check direct share on file
  const { data: directShare } = await supabase
    .from('shares')
    .select('permission')
    .eq('item_type', 'file')
    .eq('item_id', fileId)
    .eq('shared_with_user_id', userId)
    .maybeSingle();

  if (directShare) {
    if (required === 'viewer') {
      return { allowed: true, isOwner: false, permission: directShare.permission as 'editor' | 'viewer' };
    }
    if (required === 'editor') {
      if (directShare.permission === 'editor') {
        return { allowed: true, isOwner: false, permission: 'editor' };
      }
      return { allowed: false, isOwner: false, permission: 'viewer', error: 'Bu işlem için düzenleme yetkisi gereklidir.' };
    }
  }

  // 4. Check inherited share from parent folder hierarchy
  if (file.folder_id) {
    return checkFolderAccess(supabase, file.folder_id, userId, required);
  }

  return { allowed: false, isOwner: false, permission: null, error: 'Bu dosyaya erişim yetkiniz bulunmamaktadır.' };
}
