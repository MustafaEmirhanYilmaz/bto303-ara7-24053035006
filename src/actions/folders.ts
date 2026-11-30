'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult, BreadcrumbItem, Folder } from '@/types';
import { sanitizeFolderName } from '@/lib/utils/format';
import { checkFolderAccess } from '@/lib/permissions';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import {
  isLocalDbMode,
  localCreateFolder,
  localGetFolder,
  localListFolders,
  localRenameFolder,
  localMoveFolder,
  localTrashFolder,
  localCheckFolderAccess,
  localLogActivity,
} from '@/lib/db/local-db';

export async function createFolder(
  name: string,
  parentId: string | null = null
): Promise<ActionResult<Folder>> {
  const cleanName = sanitizeFolderName(name);
  if (!cleanName) {
    return { success: false, error: 'Klasör adı boş olamaz.' };
  }
  if (cleanName.length > 80) {
    return { success: false, error: 'Klasör adı en fazla 80 karakter olabilir.' };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    try {
      let effectiveOwnerId = user.id;
      if (parentId) {
        const check = localCheckFolderAccess(parentId, user.id, 'editor');
        if (!check.allowed) return { success: false, error: check.error || 'Yetkiniz yok.' };
        const parent = localGetFolder(parentId);
        if (parent) effectiveOwnerId = parent.owner_id;
      }
      const newFolder = localCreateFolder(cleanName, effectiveOwnerId, parentId);
      localLogActivity(user.id, 'create_folder', 'folder', newFolder.id, cleanName);
      revalidatePath('/dashboard');
      if (parentId) revalidatePath(`/dashboard/klasor/${parentId}`);
      return { success: true, message: 'Klasör başarıyla oluşturuldu.', data: newFolder };
    } catch (err) {
      return { success: false, error: (err as Error).message };
    }
  }

  const supabase = await createClient();
  let effectiveOwnerId = user.id;

  if (parentId) {
    const permCheck = await checkFolderAccess(supabase, parentId, user.id, 'editor');
    if (!permCheck.allowed) {
      return { success: false, error: permCheck.error || 'Bu klasörde yeni klasör oluşturma yetkiniz yok.' };
    }

    const { data: parentFolder } = await supabase
      .from('folders')
      .select('owner_id')
      .eq('id', parentId)
      .single();

    if (parentFolder) {
      effectiveOwnerId = parentFolder.owner_id;
    }
  }

  let duplicateQuery = supabase
    .from('folders')
    .select('id')
    .eq('owner_id', effectiveOwnerId)
    .is('deleted_at', null)
    .ilike('name', cleanName);

  if (parentId) {
    duplicateQuery = duplicateQuery.eq('parent_id', parentId);
  } else {
    duplicateQuery = duplicateQuery.is('parent_id', null);
  }

  const { data: existing } = await duplicateQuery.maybeSingle();
  if (existing) {
    return { success: false, error: 'Bu konumda aynı isimde bir klasör zaten mevcut.' };
  }

  const { data: newFolder, error } = await supabase
    .from('folders')
    .insert({
      name: cleanName,
      owner_id: effectiveOwnerId,
      parent_id: parentId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error || !newFolder) {
    return { success: false, error: `Klasör oluşturulamadı: ${error?.message || 'Bilinmeyen hata'}` };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'create_folder',
    item_type: 'folder',
    item_id: newFolder.id,
    item_name: cleanName,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  if (parentId) revalidatePath(`/dashboard/klasor/${parentId}`);

  return { success: true, message: 'Klasör başarıyla oluşturuldu.', data: newFolder };
}

export async function getFolder(folderId: string): Promise<{
  folder: Folder | null;
  breadcrumbs: BreadcrumbItem[];
  userPermission: 'owner' | 'editor' | 'viewer' | null;
  error?: string;
}> {
  const user = await getCurrentUser();
  if (!user) {
    return { folder: null, breadcrumbs: [], userPermission: null, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFolderAccess(folderId, user.id, 'viewer');
    if (!access.allowed) {
      return { folder: null, breadcrumbs: [], userPermission: null, error: access.error };
    }
    const folder = localGetFolder(folderId);
    if (!folder) {
      return { folder: null, breadcrumbs: [], userPermission: null, error: 'Klasör bulunamadı.' };
    }

    const breadcrumbs: BreadcrumbItem[] = [{ id: folder.id, name: folder.name }];
    let curr = folder.parent_id;
    let depth = 0;
    while (curr && depth < 20) {
      const p = localGetFolder(curr);
      if (p) {
        breadcrumbs.unshift({ id: p.id, name: p.name });
        curr = p.parent_id;
      } else {
        break;
      }
      depth++;
    }
    breadcrumbs.unshift({ id: null, name: 'Ana Sayfa' });

    return {
      folder,
      breadcrumbs,
      userPermission: access.permission as any,
    };
  }

  const supabase = await createClient();
  const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'viewer');
  if (!permCheck.allowed) {
    return { folder: null, breadcrumbs: [], userPermission: null, error: permCheck.error || 'Erişim yetkiniz yok.' };
  }

  const { data: folder, error } = await supabase
    .from('folders')
    .select('*, owner:profiles!folders_owner_id_fkey(*)')
    .eq('id', folderId)
    .single();

  if (error || !folder) {
    return { folder: null, breadcrumbs: [], userPermission: null, error: 'Klasör bulunamadı.' };
  }

  const breadcrumbs: BreadcrumbItem[] = [{ id: folder.id, name: folder.name }];
  let currentParentId = folder.parent_id;
  let depth = 0;

  while (currentParentId && depth < 20) {
    const { data: p } = await supabase
      .from('folders')
      .select('id, name, parent_id')
      .eq('id', currentParentId)
      .single();

    if (p) {
      breadcrumbs.unshift({ id: p.id, name: p.name });
      currentParentId = p.parent_id;
    } else {
      break;
    }
    depth++;
  }

  breadcrumbs.unshift({ id: null, name: 'Ana Sayfa' });

  return {
    folder,
    breadcrumbs,
    userPermission: permCheck.permission,
  };
}

export async function listFolders(
  parentId: string | null = null
): Promise<{ folders: Folder[]; error?: string }> {
  const user = await getCurrentUser();
  if (!user) {
    return { folders: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    if (parentId) {
      const access = localCheckFolderAccess(parentId, user.id, 'viewer');
      if (!access.allowed) return { folders: [], error: access.error };
      return { folders: localListFolders(user.id, parentId) };
    }
    return { folders: localListFolders(user.id, null) };
  }

  const supabase = await createClient();
  if (parentId) {
    const permCheck = await checkFolderAccess(supabase, parentId, user.id, 'viewer');
    if (!permCheck.allowed) {
      return { folders: [], error: permCheck.error };
    }

    const { data, error } = await supabase
      .from('folders')
      .select('*, owner:profiles!folders_owner_id_fkey(*)')
      .eq('parent_id', parentId)
      .is('deleted_at', null)
      .order('name', { ascending: true });

    if (error) {
      return { folders: [], error: error.message };
    }
    return { folders: data || [] };
  } else {
    const { data, error } = await supabase
      .from('folders')
      .select('*, owner:profiles!folders_owner_id_fkey(*)')
      .eq('owner_id', user.id)
      .is('parent_id', null)
      .is('deleted_at', null)
      .order('name', { ascending: true });

    if (error) {
      return { folders: [], error: error.message };
    }
    return { folders: data || [] };
  }
}

export async function renameFolder(folderId: string, newName: string): Promise<ActionResult> {
  const cleanName = sanitizeFolderName(newName);
  if (!cleanName) {
    return { success: false, error: 'Klasör adı boş olamaz.' };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFolderAccess(folderId, user.id, 'editor');
    if (!access.allowed) return { success: false, error: access.error };
    localRenameFolder(folderId, cleanName);
    localLogActivity(user.id, 'rename_folder', 'folder', folderId, cleanName);
    revalidatePath('/dashboard');
    return { success: true, message: 'Klasör başarıyla yeniden adlandırıldı.' };
  }

  const supabase = await createClient();
  const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'editor');
  if (!permCheck.allowed) {
    return { success: false, error: permCheck.error || 'Klasörü yeniden adlandırma yetkiniz yok.' };
  }

  const { data: currFolder } = await supabase
    .from('folders')
    .select('parent_id, owner_id')
    .eq('id', folderId)
    .single();

  if (!currFolder) {
    return { success: false, error: 'Klasör bulunamadı.' };
  }

  let dupQuery = supabase
    .from('folders')
    .select('id')
    .eq('owner_id', currFolder.owner_id)
    .neq('id', folderId)
    .is('deleted_at', null)
    .ilike('name', cleanName);

  if (currFolder.parent_id) {
    dupQuery = dupQuery.eq('parent_id', currFolder.parent_id);
  } else {
    dupQuery = dupQuery.is('parent_id', null);
  }

  const { data: existing } = await dupQuery.maybeSingle();
  if (existing) {
    return { success: false, error: 'Bu konumda aynı isimde başka bir klasör zaten mevcut.' };
  }

  const { error } = await supabase
    .from('folders')
    .update({
      name: cleanName,
      updated_at: new Date().toISOString(),
    })
    .eq('id', folderId);

  if (error) {
    return { success: false, error: `Yeniden adlandırma başarısız: ${error.message}` };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'rename_folder',
    item_type: 'folder',
    item_id: folderId,
    item_name: cleanName,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  return { success: true, message: 'Klasör başarıyla yeniden adlandırıldı.' };
}

export async function moveFolder(folderId: string, targetParentId: string | null): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFolderAccess(folderId, user.id, 'editor');
    if (!access.allowed) return { success: false, error: access.error };
    if (folderId === targetParentId) return { success: false, error: 'Bir klasör kendi içine taşınamaz.' };

    if (targetParentId) {
      let curr = targetParentId;
      let depth = 0;
      while (curr && depth < 30) {
        if (curr === folderId) return { success: false, error: 'Bir klasör kendi alt klasörlerinden birine taşınamaz.' };
        const p = localGetFolder(curr);
        if (!p || !p.parent_id) break;
        curr = p.parent_id;
        depth++;
      }
      const tAccess = localCheckFolderAccess(targetParentId, user.id, 'editor');
      if (!tAccess.allowed) return { success: false, error: 'Hedef klasöre taşıma izniniz yok.' };
    }

    localMoveFolder(folderId, targetParentId);
    localLogActivity(user.id, 'move_folder', 'folder', folderId);
    revalidatePath('/dashboard');
    return { success: true, message: 'Klasör başarıyla taşındı.' };
  }

  const supabase = await createClient();
  const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'editor');
  if (!permCheck.allowed) {
    return { success: false, error: permCheck.error || 'Klasörü taşıma yetkiniz yok.' };
  }

  if (folderId === targetParentId) {
    return { success: false, error: 'Bir klasör kendi içine taşınamaz.' };
  }

  if (targetParentId) {
    let curr = targetParentId;
    let depth = 0;
    while (curr && depth < 30) {
      if (curr === folderId) {
        return { success: false, error: 'Bir klasör kendi alt klasörlerinden birine taşınamaz.' };
      }
      const { data: p } = await supabase
        .from('folders')
        .select('parent_id')
        .eq('id', curr)
        .single();
      if (!p || !p.parent_id) break;
      curr = p.parent_id;
      depth++;
    }

    const targetPerm = await checkFolderAccess(supabase, targetParentId, user.id, 'editor');
    if (!targetPerm.allowed) {
      return { success: false, error: 'Hedef klasöre taşıma yetkiniz bulunmuyor.' };
    }
  } else {
    if (!permCheck.isOwner) {
      return { success: false, error: 'Yalnızca klasör sahibi klasörü kendi ana dizinine taşıyabilir.' };
    }
  }

  const { data: currFolder } = await supabase
    .from('folders')
    .select('name, owner_id')
    .eq('id', folderId)
    .single();

  if (!currFolder) {
    return { success: false, error: 'Klasör bulunamadı.' };
  }

  let dupQuery = supabase
    .from('folders')
    .select('id')
    .eq('owner_id', currFolder.owner_id)
    .neq('id', folderId)
    .is('deleted_at', null)
    .ilike('name', currFolder.name);

  if (targetParentId) {
    dupQuery = dupQuery.eq('parent_id', targetParentId);
  } else {
    dupQuery = dupQuery.is('parent_id', null);
  }

  const { data: existing } = await dupQuery.maybeSingle();
  if (existing) {
    return { success: false, error: 'Hedef klasörde aynı isimde bir klasör zaten mevcut.' };
  }

  const { error } = await supabase
    .from('folders')
    .update({
      parent_id: targetParentId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', folderId);

  if (error) {
    return { success: false, error: `Klasör taşınamadı: ${error.message}` };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'move_folder',
    item_type: 'folder',
    item_id: folderId,
    item_name: currFolder.name,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  return { success: true, message: 'Klasör başarıyla taşındı.' };
}

export async function trashFolder(folderId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFolderAccess(folderId, user.id, 'owner');
    if (!access.allowed || !access.isOwner) {
      return { success: false, error: 'Klasörü yalnızca sahibi çöp kutusuna taşıyabilir.' };
    }
    localTrashFolder(folderId);
    localLogActivity(user.id, 'trash_folder', 'folder', folderId);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/cop-kutusu');
    return { success: true, message: 'Klasör ve içerikleri çöp kutusuna taşındı.' };
  }

  const supabase = await createClient();
  const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'owner');
  if (!permCheck.allowed || !permCheck.isOwner) {
    return { success: false, error: 'Klasörü yalnızca sahibi çöp kutusuna taşıyabilir.' };
  }

  const now = new Date().toISOString();
  const folderIdsToTrash = [folderId];
  const queue = [folderId];

  while (queue.length > 0) {
    const parent = queue.shift();
    const { data: children } = await supabase
      .from('folders')
      .select('id')
      .eq('parent_id', parent!)
      .is('deleted_at', null);

    if (children && children.length > 0) {
      for (const child of children) {
        folderIdsToTrash.push(child.id);
        queue.push(child.id);
      }
    }
  }

  await supabase
    .from('folders')
    .update({ deleted_at: now })
    .in('id', folderIdsToTrash);

  await supabase
    .from('files')
    .update({ deleted_at: now })
    .in('folder_id', folderIdsToTrash);

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'trash_folder',
    item_type: 'folder',
    item_id: folderId,
    created_at: now,
  });

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/cop-kutusu');
  return { success: true, message: 'Klasör ve içerikleri çöp kutusuna taşındı.' };
}
