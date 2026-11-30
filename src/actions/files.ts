'use server';

import { createClient } from '@/lib/supabase/server';
import { ActionResult, FileItem } from '@/types';
import { sanitizeFileName } from '@/lib/utils/format';
import { checkFileAccess, checkFolderAccess } from '@/lib/permissions';
import {
  MAX_FILE_SIZE_BYTES,
  TOTAL_QUOTA_BYTES,
  validateUploadedFile,
} from '@/lib/validation/file';
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth/session';
import {
  isLocalDbMode,
  localUploadFile,
  localListFiles,
  localGetFile,
  localRenameFile,
  localMoveFile,
  localTrashFile,
  localCheckFileAccess,
  localCheckFolderAccess,
  localGetStorageQuota,
  localGetFolder,
  localLogActivity,
} from '@/lib/db/local-db';

export async function uploadFile(formData: FormData): Promise<ActionResult<FileItem>> {
  const file = formData.get('file') as File | null;
  const folderId = (formData.get('folderId') as string) || null;

  if (!file) {
    return { success: false, error: 'Lütfen bir dosya seçin.' };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  // 1. Validate file size (3 MB limit)
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      success: false,
      error: `Dosya boyutu 3 MB sınırını aşamaz. (Seçilen: ${(file.size / (1024 * 1024)).toFixed(2)} MB)`,
    };
  }

  // 2. Validate magic bytes and mime type
  const validation = await validateUploadedFile(file);
  if (!validation.valid || !validation.mimeType) {
    return {
      success: false,
      error: validation.error || 'Dosya doğrulama hatası.',
    };
  }

  // 3. Local SQLite Mode
  if (isLocalDbMode()) {
    let effectiveOwnerId = user.id;
    if (folderId) {
      const check = localCheckFolderAccess(folderId, user.id, 'editor');
      if (!check.allowed) return { success: false, error: check.error || 'Yükleme yetkiniz yok.' };
      const folder = localGetFolder(folderId);
      if (folder) effectiveOwnerId = folder.owner_id;
    }

    const quota = localGetStorageQuota(effectiveOwnerId);
    if (quota.usedBytes + file.size > TOTAL_QUOTA_BYTES) {
      return {
        success: false,
        error: `Depolama kotası (20 MB) aşılıyor! Kalan alan: ${(quota.remainingBytes / (1024 * 1024)).toFixed(2)} MB.`,
      };
    }

    const originalName = file.name;
    const cleanName = sanitizeFileName(originalName);
    const buffer = Buffer.from(await file.arrayBuffer());

    const newFile = localUploadFile(
      cleanName,
      originalName,
      validation.mimeType,
      file.size,
      effectiveOwnerId,
      folderId,
      buffer
    );

    localLogActivity(user.id, 'upload_file', 'file', newFile.id, cleanName);
    revalidatePath('/dashboard');
    if (folderId) revalidatePath(`/dashboard/klasor/${folderId}`);

    return { success: true, message: 'Dosya başarıyla yüklendi.', data: newFile };
  }

  // Remote Supabase Mode
  const supabase = await createClient();
  let effectiveOwnerId = user.id;

  if (folderId) {
    const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'editor');
    if (!permCheck.allowed) {
      return { success: false, error: permCheck.error || 'Bu klasöre dosya yükleme yetkiniz yok.' };
    }

    const { data: folder } = await supabase
      .from('folders')
      .select('owner_id')
      .eq('id', folderId)
      .single();

    if (folder) {
      effectiveOwnerId = folder.owner_id;
    }
  }

  const { data: existingFiles } = await supabase
    .from('files')
    .select('size')
    .eq('owner_id', effectiveOwnerId);

  const currentUsed = (existingFiles || []).reduce(
    (acc, curr) => acc + (Number(curr.size) || 0),
    0
  );

  if (currentUsed + file.size > TOTAL_QUOTA_BYTES) {
    const remaining = Math.max(0, TOTAL_QUOTA_BYTES - currentUsed);
    return {
      success: false,
      error: `Depolama kotası (20 MB) aşılıyor! Kalan alan: ${(remaining / (1024 * 1024)).toFixed(2)} MB, Dosya boyutu: ${(file.size / (1024 * 1024)).toFixed(2)} MB.`,
    };
  }

  const originalName = file.name;
  let cleanName = sanitizeFileName(originalName);

  let dupQuery = supabase
    .from('files')
    .select('id')
    .eq('owner_id', effectiveOwnerId)
    .is('deleted_at', null)
    .eq('name', cleanName);

  if (folderId) {
    dupQuery = dupQuery.eq('folder_id', folderId);
  } else {
    dupQuery = dupQuery.is('folder_id', null);
  }

  const { data: duplicate } = await dupQuery.maybeSingle();
  if (duplicate) {
    const extIndex = cleanName.lastIndexOf('.');
    const base = extIndex > -1 ? cleanName.substring(0, extIndex) : cleanName;
    const ext = extIndex > -1 ? cleanName.substring(extIndex) : '';
    cleanName = `${base} (${Date.now().toString().slice(-4)})${ext}`;
  }

  const storageUuid = crypto.randomUUID();
  const storagePath = `${effectiveOwnerId}/${storageUuid}-${cleanName}`;

  const fileBuffer = await file.arrayBuffer();
  const { error: storageError } = await supabase.storage
    .from('mini-drive-files')
    .upload(storagePath, fileBuffer, {
      contentType: validation.mimeType,
      upsert: false,
    });

  if (storageError) {
    return {
      success: false,
      error: `Dosya sunucuya yüklenemedi: ${storageError.message}`,
    };
  }

  const { data: newFile, error: dbError } = await supabase
    .from('files')
    .insert({
      name: cleanName,
      original_name: originalName,
      mime_type: validation.mimeType,
      size: file.size,
      owner_id: effectiveOwnerId,
      folder_id: folderId,
      storage_path: storagePath,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (dbError || !newFile) {
    await supabase.storage.from('mini-drive-files').remove([storagePath]);
    return {
      success: false,
      error: `Veri tabanı kaydı oluşturulamadı, yükleme geri alındı: ${dbError?.message || 'Bilinmeyen hata'}`,
    };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'upload_file',
    item_type: 'file',
    item_id: newFile.id,
    item_name: cleanName,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  if (folderId) revalidatePath(`/dashboard/klasor/${folderId}`);

  return {
    success: true,
    message: 'Dosya başarıyla yüklendi.',
    data: newFile,
  };
}

export async function listFiles(
  folderId: string | null = null
): Promise<{ files: FileItem[]; error?: string }> {
  const user = await getCurrentUser();
  if (!user) {
    return { files: [], error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    if (folderId) {
      const access = localCheckFolderAccess(folderId, user.id, 'viewer');
      if (!access.allowed) return { files: [], error: access.error };
      return { files: localListFiles(user.id, folderId) };
    }
    return { files: localListFiles(user.id, null) };
  }

  const supabase = await createClient();
  if (folderId) {
    const permCheck = await checkFolderAccess(supabase, folderId, user.id, 'viewer');
    if (!permCheck.allowed) {
      return { files: [], error: permCheck.error };
    }

    const { data, error } = await supabase
      .from('files')
      .select('*, owner:profiles!files_owner_id_fkey(*)')
      .eq('folder_id', folderId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (error) {
      return { files: [], error: error.message };
    }
    return { files: data || [] };
  } else {
    const { data, error } = await supabase
      .from('files')
      .select('*, owner:profiles!files_owner_id_fkey(*)')
      .eq('owner_id', user.id)
      .is('folder_id', null)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (error) {
      return { files: [], error: error.message };
    }
    return { files: data || [] };
  }
}

export async function getFile(fileId: string): Promise<{
  file: FileItem | null;
  signedUrl: string | null;
  userPermission: 'owner' | 'editor' | 'viewer' | null;
  error?: string;
}> {
  const user = await getCurrentUser();
  if (!user) {
    return { file: null, signedUrl: null, userPermission: null, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFileAccess(fileId, user.id, 'viewer');
    if (!access.allowed) return { file: null, signedUrl: null, userPermission: null, error: access.error };
    const file = localGetFile(fileId);
    if (!file) return { file: null, signedUrl: null, userPermission: null, error: 'Dosya bulunamadı.' };

    return {
      file,
      signedUrl: `/api/files/${file.id}/preview`,
      userPermission: access.permission as any,
    };
  }

  const supabase = await createClient();
  const permCheck = await checkFileAccess(supabase, fileId, user.id, 'viewer');
  if (!permCheck.allowed) {
    return { file: null, signedUrl: null, userPermission: null, error: permCheck.error || 'Erişim yetkiniz yok.' };
  }

  const { data: file, error } = await supabase
    .from('files')
    .select('*, owner:profiles!files_owner_id_fkey(*)')
    .eq('id', fileId)
    .single();

  if (error || !file) {
    return { file: null, signedUrl: null, userPermission: null, error: 'Dosya bulunamadı.' };
  }

  const { data: signedData } = await supabase.storage
    .from('mini-drive-files')
    .createSignedUrl(file.storage_path, 600, {
      download: false,
    });

  return {
    file,
    signedUrl: signedData?.signedUrl || null,
    userPermission: permCheck.permission,
  };
}

export async function getFileDownloadUrl(fileId: string): Promise<{
  downloadUrl: string | null;
  fileName: string | null;
  error?: string;
}> {
  const user = await getCurrentUser();
  if (!user) {
    return { downloadUrl: null, fileName: null, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFileAccess(fileId, user.id, 'viewer');
    if (!access.allowed) return { downloadUrl: null, fileName: null, error: access.error };
    const file = localGetFile(fileId);
    if (!file) return { downloadUrl: null, fileName: null, error: 'Dosya bulunamadı.' };

    localLogActivity(user.id, 'download_file', 'file', fileId, file.name);

    return {
      downloadUrl: `/api/files/${file.id}/download`,
      fileName: file.original_name || file.name,
    };
  }

  const supabase = await createClient();
  const permCheck = await checkFileAccess(supabase, fileId, user.id, 'viewer');
  if (!permCheck.allowed) {
    return { downloadUrl: null, fileName: null, error: permCheck.error };
  }

  const { data: file } = await supabase
    .from('files')
    .select('name, original_name, storage_path')
    .eq('id', fileId)
    .single();

  if (!file) {
    return { downloadUrl: null, fileName: null, error: 'Dosya bulunamadı.' };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'download_file',
    item_type: 'file',
    item_id: fileId,
    item_name: file.name,
    created_at: new Date().toISOString(),
  });

  const originalDownloadName = file.original_name || file.name;
  const { data: signedData, error } = await supabase.storage
    .from('mini-drive-files')
    .createSignedUrl(file.storage_path, 300, {
      download: originalDownloadName,
    });

  if (error || !signedData) {
    return { downloadUrl: null, fileName: null, error: 'İndirme bağlantısı oluşturulamadı.' };
  }

  return {
    downloadUrl: signedData.signedUrl,
    fileName: originalDownloadName,
  };
}

export async function renameFile(fileId: string, newName: string): Promise<ActionResult> {
  const cleanName = sanitizeFileName(newName);
  if (!cleanName) {
    return { success: false, error: 'Dosya adı boş olamaz.' };
  }

  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFileAccess(fileId, user.id, 'editor');
    if (!access.allowed) return { success: false, error: access.error };
    localRenameFile(fileId, cleanName);
    localLogActivity(user.id, 'rename_file', 'file', fileId, cleanName);
    revalidatePath('/dashboard');
    return { success: true, message: 'Dosya başarıyla yeniden adlandırıldı.' };
  }

  const supabase = await createClient();
  const permCheck = await checkFileAccess(supabase, fileId, user.id, 'editor');
  if (!permCheck.allowed) {
    return { success: false, error: permCheck.error || 'Dosyayı yeniden adlandırma yetkiniz yok.' };
  }

  const { data: file } = await supabase
    .from('files')
    .select('folder_id, owner_id')
    .eq('id', fileId)
    .single();

  if (!file) {
    return { success: false, error: 'Dosya bulunamadı.' };
  }

  let dupQuery = supabase
    .from('files')
    .select('id')
    .eq('owner_id', file.owner_id)
    .neq('id', fileId)
    .is('deleted_at', null)
    .eq('name', cleanName);

  if (file.folder_id) {
    dupQuery = dupQuery.eq('folder_id', file.folder_id);
  } else {
    dupQuery = dupQuery.is('folder_id', null);
  }

  const { data: existing } = await dupQuery.maybeSingle();
  if (existing) {
    return { success: false, error: 'Bu konumda aynı isimde bir dosya zaten mevcut.' };
  }

  const { error } = await supabase
    .from('files')
    .update({
      name: cleanName,
      updated_at: new Date().toISOString(),
    })
    .eq('id', fileId);

  if (error) {
    return { success: false, error: `Dosya adı güncellenemedi: ${error.message}` };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'rename_file',
    item_type: 'file',
    item_id: fileId,
    item_name: cleanName,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  return { success: true, message: 'Dosya başarıyla yeniden adlandırıldı.' };
}

export async function moveFile(fileId: string, targetFolderId: string | null): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFileAccess(fileId, user.id, 'editor');
    if (!access.allowed) return { success: false, error: access.error };
    if (targetFolderId) {
      const tAccess = localCheckFolderAccess(targetFolderId, user.id, 'editor');
      if (!tAccess.allowed) return { success: false, error: 'Hedef klasöre taşıma izniniz yok.' };
    }
    localMoveFile(fileId, targetFolderId);
    localLogActivity(user.id, 'move_file', 'file', fileId);
    revalidatePath('/dashboard');
    return { success: true, message: 'Dosya başarıyla taşındı.' };
  }

  const supabase = await createClient();
  const permCheck = await checkFileAccess(supabase, fileId, user.id, 'editor');
  if (!permCheck.allowed) {
    return { success: false, error: permCheck.error || 'Dosyayı taşıma yetkiniz yok.' };
  }

  if (targetFolderId) {
    const targetCheck = await checkFolderAccess(supabase, targetFolderId, user.id, 'editor');
    if (!targetCheck.allowed) {
      return { success: false, error: 'Hedef klasöre dosya taşıma yetkiniz bulunmuyor.' };
    }
  } else {
    if (!permCheck.isOwner) {
      return { success: false, error: 'Yalnızca dosya sahibi dosyayı ana dizine taşıyabilir.' };
    }
  }

  const { data: file } = await supabase
    .from('files')
    .select('name, owner_id')
    .eq('id', fileId)
    .single();

  if (!file) {
    return { success: false, error: 'Dosya bulunamadı.' };
  }

  let dupQuery = supabase
    .from('files')
    .select('id')
    .eq('owner_id', file.owner_id)
    .neq('id', fileId)
    .is('deleted_at', null)
    .eq('name', file.name);

  if (targetFolderId) {
    dupQuery = dupQuery.eq('folder_id', targetFolderId);
  } else {
    dupQuery = dupQuery.is('folder_id', null);
  }

  const { data: existing } = await dupQuery.maybeSingle();
  if (existing) {
    return { success: false, error: 'Hedef klasörde aynı isimde bir dosya zaten mevcut.' };
  }

  const { error } = await supabase
    .from('files')
    .update({
      folder_id: targetFolderId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', fileId);

  if (error) {
    return { success: false, error: `Dosya taşınamadı: ${error.message}` };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'move_file',
    item_type: 'file',
    item_id: fileId,
    item_name: file.name,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  return { success: true, message: 'Dosya başarıyla taşındı.' };
}

export async function trashFile(fileId: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { success: false, error: 'Oturum açmanız gerekiyor.' };
  }

  if (isLocalDbMode()) {
    const access = localCheckFileAccess(fileId, user.id, 'owner');
    if (!access.allowed || !access.isOwner) {
      return { success: false, error: 'Dosyayı yalnızca sahibi çöp kutusuna taşıyabilir.' };
    }
    localTrashFile(fileId);
    localLogActivity(user.id, 'trash_file', 'file', fileId);
    revalidatePath('/dashboard');
    revalidatePath('/dashboard/cop-kutusu');
    return { success: true, message: 'Dosya çöp kutusuna taşındı.' };
  }

  const supabase = await createClient();
  const permCheck = await checkFileAccess(supabase, fileId, user.id, 'owner');
  if (!permCheck.allowed || !permCheck.isOwner) {
    return { success: false, error: 'Dosyayı yalnızca sahibi çöp kutusuna taşıyabilir.' };
  }

  const { error } = await supabase
    .from('files')
    .update({
      deleted_at: new Date().toISOString(),
    })
    .eq('id', fileId);

  if (error) {
    return { success: false, error: `Dosya silinemedi: ${error.message}` };
  }

  await supabase.from('activity_logs').insert({
    user_id: user.id,
    action: 'trash_file',
    item_type: 'file',
    item_id: fileId,
    created_at: new Date().toISOString(),
  });

  revalidatePath('/dashboard');
  revalidatePath('/dashboard/cop-kutusu');
  return { success: true, message: 'Dosya çöp kutusuna taşındı.' };
}
