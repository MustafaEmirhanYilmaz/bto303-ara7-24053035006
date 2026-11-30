'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult, FileItem, Folder } from '@/types';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import {
  isLocalDbMode,
  localListTrash,
  localRestoreItem,
  localPermanentlyDeleteItem,
  localEmptyTrash,
} from '@/lib/db/local-db';

export interface TrashListResult {
  folders: Folder[];
  files: FileItem[];
  error?: string;
}

export async function listTrash(): Promise<TrashListResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { folders: [], files: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    return localListTrash(user.id);
  }

  const supabase = await createClient();
  const { data: folders, error: folderError } = await supabase
    .from('folders')
    .select('*, owner:profiles!folders_owner_id_fkey(*)')
    .eq('owner_id', user.id)
    .not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false });

  const { data: files, error: fileError } = await supabase
    .from('files')
    .select('*, owner:profiles!files_owner_id_fkey(*)')
    .eq('owner_id', user.id)
    .not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false });

  if (folderError || fileError) {
    return {
      folders: [],
      files: [],
      error: folderError?.message || fileError?.message,
    };
  }

  return {
    folders: folders || [],
    files: files || [],
  };
}

export async function restoreItem(
  type: 'file' | 'folder',
  id: string
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    try {
      localRestoreItem(type, id, user.id);
      revalidatePath('/dashboard');
      revalidatePath('/dashboard/cop-kutusu');
      return { success: true, message: 'Öğe başarıyla geri yüklendi.' };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  const supabase = await createClient();
  if (type === 'file') {
    const { data: file } = await supabase
      .from('files')
      .select('folder_id, name, owner_id')
      .eq('id', id)
      .eq('owner_id', user.id)
      .single();

    if (!file) {
      return { success: false, error: 'Dosya bulunamadı veya yetkiniz yok.' };
    }

    let targetFolderId = file.folder_id;

    if (targetFolderId) {
      const { data: parent } = await supabase
        .from('folders')
        .select('id, deleted_at')
        .eq('id', targetFolderId)
        .single();

      if (!parent || parent.deleted_at !== null) {
        targetFolderId = null;
      }
    }

    const { error } = await supabase
      .from('files')
      .update({
        deleted_at: null,
        folder_id: targetFolderId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      return { success: false, error: `Dosya geri yüklenemedi: ${error.message}` };
    }

    await supabase.from('activity_logs').insert({
      user_id: user.id,
      action: 'restore_file',
      item_type: 'file',
      item_id: id,
      item_name: file.name,
      created_at: new Date().toISOString(),
    });
  } else {
    const { data: folder } = await supabase
      .from('folders')
      .select('parent_id, name, owner_id')
      .eq('id', id)
      .eq('owner_id', user.id)
      .single();

    if (!folder) {
      return { success: false, error: 'Klasör bulunamadı veya yetkiniz yok.' };
    }

    let targetParentId = folder.parent_id;

    if (targetParentId) {
      const { data: parent } = await supabase
        .from('folders')
        .select('id, deleted_at')
        .eq('id', targetParentId)
        .single();

      if (!parent || parent.deleted_at !== null) {
        targetParentId = null;
      }
    }

    const { error } = await supabase
      .from('folders')
      .update({
        deleted_at: null,
        parent_id: targetParentId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      return { success: false, error: `Klasör geri yüklenemedi: ${error.message}` };
    }

    await supabase
      .from('folders')
      .update({ deleted_at: null })
      .eq('parent_id', id);

    await supabase
      .from('files')
      .update({ deleted_at: null })
      .eq('folder_id', id);

    await supabase.from('activity_logs').insert({
      user_id: user.id,
      action: 'restore_folder',
      item_type: 'folder',
      item_id: id,
      item_name: folder.name,
      created_at: new Date().toISOString(),
    });
  }

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/cop-kutusu');
  return { success: true, message: 'Öğe başarıyla geri yüklendi.' };
}

export async function permanentlyDeleteItem(
  type: 'file' | 'folder',
  id: string
): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    try {
      localPermanentlyDeleteItem(type, id, user.id);
      revalidatePath('/dashboard');
      revalidatePath('/dashboard/cop-kutusu');
      return { success: true, message: 'Öğe kalıcı olarak silindi ve depolama alanı güncellendi.' };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  const supabase = await createClient();
  if (type === 'file') {
    const { data: file } = await supabase
      .from('files')
      .select('storage_path, name')
      .eq('id', id)
      .eq('owner_id', user.id)
      .single();

    if (!file) {
      return { success: false, error: 'Dosya bulunamadı veya yetkiniz yok.' };
    }

    if (file.storage_path) {
      await supabase.storage.from('mini-drive-files').remove([file.storage_path]);
    }

    await supabase.from('shares').delete().eq('item_type', 'file').eq('item_id', id);
    await supabase.from('public_links').delete().eq('item_type', 'file').eq('item_id', id);

    const { error } = await supabase.from('files').delete().eq('id', id);
    if (error) {
      return { success: false, error: `Dosya silinemedi: ${error.message}` };
    }
  } else {
    const { data: folder } = await supabase
      .from('folders')
      .select('id, name')
      .eq('id', id)
      .eq('owner_id', user.id)
      .single();

    if (!folder) {
      return { success: false, error: 'Klasör bulunamadı veya yetkiniz yok.' };
    }

    const folderIds = [id];
    const queue = [id];

    while (queue.length > 0) {
      const parent = queue.shift();
      const { data: children } = await supabase
        .from('folders')
        .select('id')
        .eq('parent_id', parent!);

      if (children && children.length > 0) {
        for (const child of children) {
          folderIds.push(child.id);
          queue.push(child.id);
        }
      }
    }

    const { data: nestedFiles } = await supabase
      .from('files')
      .select('id, storage_path')
      .in('folder_id', folderIds);

    if (nestedFiles && nestedFiles.length > 0) {
      const paths = nestedFiles.map((f) => f.storage_path).filter(Boolean);
      if (paths.length > 0) {
        await supabase.storage.from('mini-drive-files').remove(paths);
      }
      const fileIds = nestedFiles.map((f) => f.id);
      await supabase.from('shares').delete().eq('item_type', 'file').in('item_id', fileIds);
      await supabase.from('public_links').delete().eq('item_type', 'file').in('item_id', fileIds);
      await supabase.from('files').delete().in('id', fileIds);
    }

    await supabase.from('shares').delete().eq('item_type', 'folder').in('item_id', folderIds);
    await supabase.from('public_links').delete().eq('item_type', 'folder').in('item_id', folderIds);
    await supabase.from('folders').delete().in('id', folderIds);
  }

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/cop-kutusu');
  return { success: true, message: 'Öğe kalıcı olarak silindi ve depolama alanı güncellendi.' };
}

export async function emptyTrash(): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    try {
      localEmptyTrash(user.id);
      revalidatePath('/dashboard');
      revalidatePath('/dashboard/cop-kutusu');
      return { success: true, message: 'Çöp kutusu tamamen boşaltıldı ve depolama kotası güncellendi.' };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  const supabase = await createClient();
  const { data: trashedFiles } = await supabase
    .from('files')
    .select('id, storage_path')
    .eq('owner_id', user.id)
    .not('deleted_at', 'is', null);

  if (trashedFiles && trashedFiles.length > 0) {
    const paths = trashedFiles.map((f) => f.storage_path).filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from('mini-drive-files').remove(paths);
    }
    const fileIds = trashedFiles.map((f) => f.id);
    await supabase.from('shares').delete().eq('item_type', 'file').in('item_id', fileIds);
    await supabase.from('public_links').delete().eq('item_type', 'file').in('item_id', fileIds);
    await supabase.from('files').delete().in('id', fileIds);
  }

  const { data: trashedFolders } = await supabase
    .from('folders')
    .select('id')
    .eq('owner_id', user.id)
    .not('deleted_at', 'is', null);

  if (trashedFolders && trashedFolders.length > 0) {
    const folderIds = trashedFolders.map((f) => f.id);
    await supabase.from('shares').delete().eq('item_type', 'folder').in('item_id', folderIds);
    await supabase.from('public_links').delete().eq('item_type', 'folder').in('item_id', folderIds);
    await supabase.from('folders').delete().in('id', folderIds);
  }

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/cop-kutusu');
  return { success: true, message: 'Çöp kutusu tamamen boşaltıldı ve depolama kotası güncellendi.' };
}
