'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult, BreadcrumbItem, Folder } from '@/types';
import { sanitizeFolderName } from '@/lib/utils/format';
import { checkFolderAccess } from '@/lib/permissions';
import { revalidatePath } from 'next/cache';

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

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  // 1. Permission check on parent folder if specified
  let effectiveOwnerId = user.id;

  if (parentId) {
    const permCheck = await checkFolderAccess(supabase, parentId, user.id, 'editor');
    if (!permCheck.allowed) {
      return { success: false, error: permCheck.error || 'Bu klasörde yeni klasör oluşturma yetkiniz yok.' };
    }

    // Inherit the owner of the parent folder to keep the shared space consistent
    const { data: parentFolder } = await supabase
      .from('folders')
      .select('owner_id')
      .eq('id', parentId)
      .single();

    if (parentFolder) {
      effectiveOwnerId = parentFolder.owner_id;
    }
  }

  // 2. Duplicate folder check in same parent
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

  // 3. Insert folder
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

  // 4. Log activity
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { folder: null, breadcrumbs: [], userPermission: null, error: 'Oturum açmanız gerekiyor.' };
  }

  // Check access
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

  // Build breadcrumbs recursively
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

  // Always prepend Root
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { folders: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (parentId) {
    // Check permission to view parent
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
    // Root level: only list user's own root folders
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

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'editor');
  if (!permCheck.allowed) {
    return { success: false, error: permCheck.error || 'Klasörü yeniden adlandırma yetkiniz yok.' };
  }

  // Fetch current folder parent
  const { data: currFolder } = await supabase
    .from('folders')
    .select('parent_id, owner_id')
    .eq('id', folderId)
    .single();

  if (!currFolder) {
    return { success: false, error: 'Klasör bulunamadı.' };
  }

  // Duplicate check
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  // 1. Check permission on the folder to be moved (editor or owner)
  const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'editor');
  if (!permCheck.allowed) {
    return { success: false, error: permCheck.error || 'Klasörü taşıma yetkiniz yok.' };
  }

  // 2. Prevent moving folder into itself
  if (folderId === targetParentId) {
    return { success: false, error: 'Bir klasör kendi içine taşınamaz.' };
  }

  // 3. Prevent cycle: targetParentId cannot be a descendant of folderId!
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

    // 4. Check permission on destination folder (editor or owner)
    const targetPerm = await checkFolderAccess(supabase, targetParentId, user.id, 'editor');
    if (!targetPerm.allowed) {
      return { success: false, error: 'Hedef klasöre taşıma yetkiniz bulunmuyor.' };
    }
  } else {
    // Moving to root: only the owner of the folder can move to their root
    if (!permCheck.isOwner) {
      return { success: false, error: 'Yalnızca klasör sahibi klasörü kendi ana dizinine taşıyabilir.' };
    }
  }

  // 5. Check duplicate in target parent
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

  // 6. Update folder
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
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  // ONLY OWNER can trash
  const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'owner');
  if (!permCheck.allowed || !permCheck.isOwner) {
    return { success: false, error: 'Klasörü yalnızca sahibi çöp kutusuna taşıyabilir.' };
  }

  const now = new Date().toISOString();

  // Find all recursive subfolder IDs to cascade soft-delete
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

  // Soft-delete all subfolders
  await supabase
    .from('folders')
    .update({ deleted_at: now })
    .in('id', folderIdsToTrash);

  // Soft-delete all files in these folders
  await supabase
    .from('files')
    .update({ deleted_at: now })
    .in('folder_id', folderIdsToTrash);

  // Log activity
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
