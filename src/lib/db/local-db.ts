// @ts-expect-error node:sqlite is natively built into Node 22+
import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import {
  Folder,
  FileItem,
  Profile,
  Share,
  ActivityLog,
  PublicLink,
  StorageQuota,
  SharePermission,
  ItemType,
} from '@/types';
import { TOTAL_QUOTA_BYTES } from '@/lib/validation/file';
import { formatBytes } from '@/lib/utils/format';

export function isLocalDbMode(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return !url || url.includes('placeholder') || !process.env.SUPABASE_SERVICE_ROLE_KEY;
}

const STORAGE_DIR = path.resolve(process.cwd(), '.local_storage');
const DB_PATH = path.join(STORAGE_DIR, 'mini-drive.sqlite');
const FILES_DIR = path.join(STORAGE_DIR, 'mini-drive-files');

// Ensure directories exist
if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });
if (!fs.existsSync(FILES_DIR)) fs.mkdirSync(FILES_DIR, { recursive: true });

let dbInstance: DatabaseSync | null = null;

export function getLocalDb(): DatabaseSync {
  if (dbInstance) return dbInstance;

  dbInstance = new DatabaseSync(DB_PATH);

  // Initialize tables
  dbInstance.exec(`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS folders (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      parent_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      is_starred INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (owner_id) REFERENCES profiles(id)
    );

    CREATE TABLE IF NOT EXISTS files (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      owner_id TEXT NOT NULL,
      folder_id TEXT,
      storage_path TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      is_starred INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (owner_id) REFERENCES profiles(id)
    );

    CREATE TABLE IF NOT EXISTS shares (
      id TEXT PRIMARY KEY,
      owner_id TEXT NOT NULL,
      shared_with_user_id TEXT NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      permission TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(shared_with_user_id, item_type, item_id)
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_name TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS public_links (
      id TEXT PRIMARY KEY,
      token TEXT UNIQUE NOT NULL,
      item_type TEXT NOT NULL,
      item_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      expires_at TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );
  `);

  seedDemoData(dbInstance);

  return dbInstance;
}

// Sample file buffers
const samplePdf = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000108 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n185\n%%EOF\n'
);

const samplePng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const sampleJpg = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
  0x00, 0x03, 0x02, 0x02, 0x03, 0x02, 0x02, 0x03, 0x03, 0x03, 0x03, 0x04,
  0x03, 0x03, 0x04, 0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07,
  0x07, 0x06, 0x08, 0x0c, 0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d,
  0x0e, 0x12, 0x10, 0x0d, 0x0e, 0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10,
  0x11, 0x13, 0x14, 0x15, 0x15, 0x15, 0x0c, 0x0f, 0x17, 0x18, 0x16, 0x14,
  0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
  0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x00, 0x00, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00,
  0x3f, 0x00, 0x37, 0xff, 0xd9,
]);

function seedDemoData(db: DatabaseSync) {
  const userA = db.prepare('SELECT id FROM profiles WHERE email = ?').get('a@demo.com') as { id: string } | undefined;

  const now = new Date().toISOString();
  const userAId = '11111111-1111-1111-1111-111111111111';
  const userBId = '22222222-2222-2222-2222-222222222222';

  if (!userA) {
    // Insert User A and User B
    db.prepare('INSERT INTO profiles VALUES (?, ?, ?, ?, ?, ?)').run(
      userAId,
      'Hesap A (Demo)',
      'a@demo.com',
      'Demo1234',
      now,
      now
    );
    db.prepare('INSERT INTO profiles VALUES (?, ?, ?, ?, ?, ?)').run(
      userBId,
      'Hesap B (Demo)',
      'b@demo.com',
      'Demo1234',
      now,
      now
    );

    // Folders for A
    const fUni = 'f-uni-001';
    const fBto = 'f-bto-002';
    const fOdev = 'f-odev-003';
    const fNot = 'f-not-004';
    const fProj = 'f-proj-005';
    const fKisisel = 'f-kisisel-006';
    const fBelgeler = 'f-belgeler-007';
    const fGorseller = 'f-gorseller-008';
    const fPaylasilan = 'f-paylasilan-009';

    const insertFolder = db.prepare('INSERT INTO folders VALUES (?, ?, ?, ?, ?, ?, NULL, 0)');
    insertFolder.run(fUni, 'Üniversite', userAId, null, now, now);
    insertFolder.run(fBto, 'BTÖ-303', userAId, fUni, now, now);
    insertFolder.run(fOdev, 'Ödevler', userAId, fBto, now, now);
    insertFolder.run(fNot, 'Ders Notları', userAId, fBto, now, now);
    insertFolder.run(fProj, 'Projeler', userAId, fUni, now, now);
    insertFolder.run(fKisisel, 'Kişisel', userAId, null, now, now);
    insertFolder.run(fBelgeler, 'Belgeler', userAId, fKisisel, now, now);
    insertFolder.run(fGorseller, 'Görseller', userAId, fKisisel, now, now);
    insertFolder.run(fPaylasilan, 'Paylaşılan Klasör', userAId, null, now, now);

    // Share "Paylaşılan Klasör" with User B (Editor)
    db.prepare('INSERT INTO shares VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
      'share-001',
      userAId,
      userBId,
      'folder',
      fPaylasilan,
      'editor',
      now,
      now
    );

    // Save sample physical files on disk
    const saveSample = (name: string, buffer: Buffer, ownerId: string, folderId: string | null, mime: string) => {
      const fileId = crypto.randomUUID();
      const storagePath = `${ownerId}/${fileId}-${name}`;
      const fullPath = path.join(FILES_DIR, storagePath);
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fullPath, buffer);

      db.prepare('INSERT INTO files VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0)').run(
        fileId,
        name,
        name,
        mime,
        buffer.length,
        ownerId,
        folderId,
        storagePath,
        now,
        now
      );
    };

    saveSample('BTO303_AraUygulama6_Raporu.pdf', samplePdf, userAId, fOdev, 'application/pdf');
    saveSample('Hafta_6_Ders_Notu.pdf', samplePdf, userAId, fNot, 'application/pdf');
    saveSample('BTO_Donem_Projesi.pdf', samplePdf, userAId, fProj, 'application/pdf');
    saveSample('Kimlik_Belgesi.pdf', samplePdf, userAId, fBelgeler, 'application/pdf');
    saveSample('Gazi_Logo.png', samplePng, userAId, fGorseller, 'image/png');
    saveSample('Proje_Sunumu.pdf', samplePdf, userAId, fPaylasilan, 'application/pdf');
    saveSample('Ortak_Calisma_Gorseli.jpg', sampleJpg, userAId, fPaylasilan, 'image/jpeg');

    // Folders for B
    const fBFolder = 'f-b-ozel-010';
    insertFolder.run(fBFolder, 'B Özel Çalışma Alanı', userBId, null, now, now);
    saveSample('B_Notlar.pdf', samplePdf, userBId, fBFolder, 'application/pdf');
    saveSample('B_Ekran_Goruntusu.png', samplePng, userBId, null, 'image/png');
  }
}

function toPlain<T>(obj: T): T {
  if (!obj) return obj;
  return JSON.parse(JSON.stringify(obj));
}

// -------------------------------------------------------------
// LOCAL DB HELPER API
// -------------------------------------------------------------

export function localAuthenticate(email: string, pass: string): Profile | null {
  const db = getLocalDb();
  const row = db.prepare('SELECT * FROM profiles WHERE lower(email) = lower(?) AND password = ?').get(email, pass) as any;
  if (!row) return null;
  return toPlain({
    id: String(row.id),
    full_name: String(row.full_name),
    email: String(row.email),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  });
}

export function localRegister(email: string, pass: string, fullName: string): Profile {
  const db = getLocalDb();
  const existing = db.prepare('SELECT id FROM profiles WHERE lower(email) = lower(?)').get(email);
  if (existing) {
    throw new Error('Bu e-posta adresi ile kayıtlı bir hesap zaten var.');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO profiles VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    fullName,
    email.toLowerCase(),
    pass,
    now,
    now
  );

  return toPlain({
    id,
    full_name: fullName,
    email: email.toLowerCase(),
    created_at: now,
    updated_at: now,
  });
}

export function localGetProfile(userId: string): Profile | null {
  const db = getLocalDb();
  const row = db.prepare('SELECT id, full_name, email, created_at, updated_at FROM profiles WHERE id = ?').get(userId) as any;
  if (!row) return null;
  return toPlain({
    id: String(row.id),
    full_name: String(row.full_name),
    email: String(row.email),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  });
}

export function localUpdateProfile(userId: string, fullName: string): Profile {
  const db = getLocalDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE profiles SET full_name = ?, updated_at = ? WHERE id = ?').run(fullName, now, userId);
  return localGetProfile(userId)!;
}

export function localGetStorageQuota(userId: string): StorageQuota {
  const db = getLocalDb();
  const rows = db.prepare('SELECT size FROM files WHERE owner_id = ?').all(userId) as Array<{ size: number }>;
  const usedBytes = rows.reduce((acc, curr) => acc + (Number(curr.size) || 0), 0);
  const remainingBytes = Math.max(0, TOTAL_QUOTA_BYTES - usedBytes);
  const percentage = Math.min(100, Math.round((usedBytes / TOTAL_QUOTA_BYTES) * 100));

  return toPlain({
    usedBytes,
    totalBytes: TOTAL_QUOTA_BYTES,
    usedFormatted: formatBytes(usedBytes),
    totalFormatted: formatBytes(TOTAL_QUOTA_BYTES),
    percentage,
    remainingBytes,
    isFull: usedBytes >= TOTAL_QUOTA_BYTES,
  });
}

export function localDeleteAccount(userId: string) {
  const db = getLocalDb();
  // Remove files from disk
  const files = db.prepare('SELECT storage_path FROM files WHERE owner_id = ?').all(userId) as Array<{ storage_path: string }>;
  for (const f of files) {
    const full = path.join(FILES_DIR, f.storage_path);
    if (fs.existsSync(full)) fs.unlinkSync(full);
  }

  db.prepare('DELETE FROM shares WHERE owner_id = ? OR shared_with_user_id = ?').run(userId, userId);
  db.prepare('DELETE FROM public_links WHERE owner_id = ?').run(userId);
  db.prepare('DELETE FROM activity_logs WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM files WHERE owner_id = ?').run(userId);
  db.prepare('DELETE FROM folders WHERE owner_id = ?').run(userId);
  db.prepare('DELETE FROM profiles WHERE id = ?').run(userId);
}

// FOLDERS
export function localListFolders(userId: string, parentId: string | null = null): Folder[] {
  const db = getLocalDb();
  if (parentId) {
    const rows = db.prepare(`
      SELECT f.*, p.full_name as owner_name, p.email as owner_email
      FROM folders f
      JOIN profiles p ON f.owner_id = p.id
      WHERE f.parent_id = ? AND f.deleted_at IS NULL
      ORDER BY f.name ASC
    `).all(parentId) as any[];

    return toPlain(rows.map((r) => ({
      ...r,
      is_starred: Boolean(r.is_starred),
      owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' },
    })));
  } else {
    // Root folders owned by user
    const rows = db.prepare(`
      SELECT f.*, p.full_name as owner_name, p.email as owner_email
      FROM folders f
      JOIN profiles p ON f.owner_id = p.id
      WHERE f.owner_id = ? AND f.parent_id IS NULL AND f.deleted_at IS NULL
      ORDER BY f.name ASC
    `).all(userId) as any[];

    return toPlain(rows.map((r) => ({
      ...r,
      is_starred: Boolean(r.is_starred),
      owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' },
    })));
  }
}

export function localGetFolder(folderId: string): Folder | null {
  const db = getLocalDb();
  const row = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM folders f
    JOIN profiles p ON f.owner_id = p.id
    WHERE f.id = ?
  `).get(folderId) as any;

  if (!row) return null;
  return toPlain({
    ...row,
    is_starred: Boolean(row.is_starred),
    owner: { id: row.owner_id, full_name: row.owner_name, email: row.owner_email, created_at: '', updated_at: '' },
  });
}

export function localCreateFolder(name: string, ownerId: string, parentId: string | null): Folder {
  const db = getLocalDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  // duplicate check
  let dupQuery = 'SELECT id FROM folders WHERE owner_id = ? AND deleted_at IS NULL AND lower(name) = lower(?)';
  const params: any[] = [ownerId, name];
  if (parentId) {
    dupQuery += ' AND parent_id = ?';
    params.push(parentId);
  } else {
    dupQuery += ' AND parent_id IS NULL';
  }

  const existing = db.prepare(dupQuery).get(...params);
  if (existing) {
    throw new Error('Bu konumda aynı isimde bir klasör zaten mevcut.');
  }

  db.prepare('INSERT INTO folders VALUES (?, ?, ?, ?, ?, ?, NULL, 0)').run(
    id,
    name,
    ownerId,
    parentId,
    now,
    now
  );

  return localGetFolder(id)!;
}

export function localRenameFolder(folderId: string, newName: string) {
  const db = getLocalDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE folders SET name = ?, updated_at = ? WHERE id = ?').run(newName, now, folderId);
}

export function localMoveFolder(folderId: string, targetParentId: string | null) {
  const db = getLocalDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE folders SET parent_id = ?, updated_at = ? WHERE id = ?').run(targetParentId, now, folderId);
}

export function localTrashFolder(folderId: string) {
  const db = getLocalDb();
  const now = new Date().toISOString();

  // Find all recursive subfolders
  const folderIds = [folderId];
  const queue = [folderId];
  while (queue.length > 0) {
    const parent = queue.shift()!;
    const children = db.prepare('SELECT id FROM folders WHERE parent_id = ? AND deleted_at IS NULL').all(parent) as Array<{ id: string }>;
    for (const c of children) {
      folderIds.push(c.id);
      queue.push(c.id);
    }
  }

  for (const id of folderIds) {
    db.prepare('UPDATE folders SET deleted_at = ? WHERE id = ?').run(now, id);
    db.prepare('UPDATE files SET deleted_at = ? WHERE folder_id = ?').run(now, id);
  }
}

// FILES
export function localListFiles(userId: string, folderId: string | null = null): FileItem[] {
  const db = getLocalDb();
  if (folderId) {
    const rows = db.prepare(`
      SELECT f.*, p.full_name as owner_name, p.email as owner_email
      FROM files f
      JOIN profiles p ON f.owner_id = p.id
      WHERE f.folder_id = ? AND f.deleted_at IS NULL
      ORDER BY f.created_at DESC
    `).all(folderId) as any[];

    return toPlain(rows.map((r) => ({
      ...r,
      is_starred: Boolean(r.is_starred),
      owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' },
    })));
  } else {
    const rows = db.prepare(`
      SELECT f.*, p.full_name as owner_name, p.email as owner_email
      FROM files f
      JOIN profiles p ON f.owner_id = p.id
      WHERE f.owner_id = ? AND f.folder_id IS NULL AND f.deleted_at IS NULL
      ORDER BY f.created_at DESC
    `).all(userId) as any[];

    return toPlain(rows.map((r) => ({
      ...r,
      is_starred: Boolean(r.is_starred),
      owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' },
    })));
  }
}

export function localGetFile(fileId: string): FileItem | null {
  const db = getLocalDb();
  const row = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM files f
    JOIN profiles p ON f.owner_id = p.id
    WHERE f.id = ?
  `).get(fileId) as any;

  if (!row) return null;
  return toPlain({
    ...row,
    is_starred: Boolean(row.is_starred),
    owner: { id: row.owner_id, full_name: row.owner_name, email: row.owner_email, created_at: '', updated_at: '' },
  });
}

export function localUploadFile(
  name: string,
  originalName: string,
  mimeType: string,
  size: number,
  ownerId: string,
  folderId: string | null,
  buffer: Buffer
): FileItem {
  const db = getLocalDb();
  const id = crypto.randomUUID();
  const storagePath = `${ownerId}/${id}-${name}`;
  const now = new Date().toISOString();

  // Save to disk
  const fullPath = path.join(FILES_DIR, storagePath);
  const dir = path.dirname(fullPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(fullPath, buffer);

  db.prepare('INSERT INTO files VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 0)').run(
    id,
    name,
    originalName,
    mimeType,
    size,
    ownerId,
    folderId,
    storagePath,
    now,
    now
  );

  return localGetFile(id)!;
}

export function localRenameFile(fileId: string, newName: string) {
  const db = getLocalDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE files SET name = ?, updated_at = ? WHERE id = ?').run(newName, now, fileId);
}

export function localMoveFile(fileId: string, targetFolderId: string | null) {
  const db = getLocalDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE files SET folder_id = ?, updated_at = ? WHERE id = ?').run(targetFolderId, now, fileId);
}

export function localTrashFile(fileId: string) {
  const db = getLocalDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE files SET deleted_at = ? WHERE id = ?').run(now, fileId);
}

export function localGetFileBuffer(storagePath: string): Buffer | null {
  const fullPath = path.join(FILES_DIR, storagePath);
  if (fs.existsSync(fullPath)) {
    return fs.readFileSync(fullPath);
  }
  return null;
}

// TRASH
export function localListTrash(userId: string) {
  const db = getLocalDb();
  const folders = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM folders f
    JOIN profiles p ON f.owner_id = p.id
    WHERE f.owner_id = ? AND f.deleted_at IS NOT NULL
    ORDER BY f.deleted_at DESC
  `).all(userId) as any[];

  const files = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM files f
    JOIN profiles p ON f.owner_id = p.id
    WHERE f.owner_id = ? AND f.deleted_at IS NOT NULL
    ORDER BY f.deleted_at DESC
  `).all(userId) as any[];

  return toPlain({
    folders: folders.map((r) => ({
      ...r,
      is_starred: Boolean(r.is_starred),
      owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' },
    })),
    files: files.map((r) => ({
      ...r,
      is_starred: Boolean(r.is_starred),
      owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' },
    })),
  });
}

export function localRestoreItem(type: 'file' | 'folder', id: string, userId: string) {
  const db = getLocalDb();
  const now = new Date().toISOString();

  if (type === 'file') {
    const f = db.prepare('SELECT folder_id FROM files WHERE id = ? AND owner_id = ?').get(id, userId) as any;
    if (!f) throw new Error('Dosya bulunamadı.');
    let targetFolder = f.folder_id;
    if (targetFolder) {
      const p = db.prepare('SELECT deleted_at FROM folders WHERE id = ?').get(targetFolder) as any;
      if (!p || p.deleted_at !== null) targetFolder = null;
    }
    db.prepare('UPDATE files SET deleted_at = NULL, folder_id = ?, updated_at = ? WHERE id = ?').run(targetFolder, now, id);
  } else {
    const folder = db.prepare('SELECT parent_id FROM folders WHERE id = ? AND owner_id = ?').get(id, userId) as any;
    if (!folder) throw new Error('Klasör bulunamadı.');
    let targetParent = folder.parent_id;
    if (targetParent) {
      const p = db.prepare('SELECT deleted_at FROM folders WHERE id = ?').get(targetParent) as any;
      if (!p || p.deleted_at !== null) targetParent = null;
    }
    db.prepare('UPDATE folders SET deleted_at = NULL, parent_id = ?, updated_at = ? WHERE id = ?').run(targetParent, now, id);
    db.prepare('UPDATE folders SET deleted_at = NULL WHERE parent_id = ?').run(id);
    db.prepare('UPDATE files SET deleted_at = NULL WHERE folder_id = ?').run(id);
  }
}

export function localPermanentlyDeleteItem(type: 'file' | 'folder', id: string, userId: string) {
  const db = getLocalDb();

  if (type === 'file') {
    const f = db.prepare('SELECT storage_path FROM files WHERE id = ? AND owner_id = ?').get(id, userId) as any;
    if (f) {
      const full = path.join(FILES_DIR, f.storage_path);
      if (fs.existsSync(full)) fs.unlinkSync(full);
      db.prepare('DELETE FROM shares WHERE item_type = "file" AND item_id = ?').run(id);
      db.prepare('DELETE FROM public_links WHERE item_type = "file" AND item_id = ?').run(id);
      db.prepare('DELETE FROM files WHERE id = ?').run(id);
    }
  } else {
    // Delete folder and all children
    const folderIds = [id];
    const queue = [id];
    while (queue.length > 0) {
      const p = queue.shift()!;
      const children = db.prepare('SELECT id FROM folders WHERE parent_id = ?').all(p) as Array<{ id: string }>;
      for (const c of children) {
        folderIds.push(c.id);
        queue.push(c.id);
      }
    }

    for (const fId of folderIds) {
      const files = db.prepare('SELECT storage_path, id FROM files WHERE folder_id = ?').all(fId) as any[];
      for (const f of files) {
        const full = path.join(FILES_DIR, f.storage_path);
        if (fs.existsSync(full)) fs.unlinkSync(full);
        db.prepare('DELETE FROM shares WHERE item_type = "file" AND item_id = ?').run(f.id);
        db.prepare('DELETE FROM public_links WHERE item_type = "file" AND item_id = ?').run(f.id);
        db.prepare('DELETE FROM files WHERE id = ?').run(f.id);
      }
      db.prepare('DELETE FROM shares WHERE item_type = "folder" AND item_id = ?').run(fId);
      db.prepare('DELETE FROM public_links WHERE item_type = "folder" AND item_id = ?').run(fId);
      db.prepare('DELETE FROM folders WHERE id = ?').run(fId);
    }
  }
}

export function localEmptyTrash(userId: string) {
  const db = getLocalDb();
  const trashedFiles = db.prepare('SELECT id, storage_path FROM files WHERE owner_id = ? AND deleted_at IS NOT NULL').all(userId) as any[];
  for (const f of trashedFiles) {
    const full = path.join(FILES_DIR, f.storage_path);
    if (fs.existsSync(full)) fs.unlinkSync(full);
    db.prepare('DELETE FROM shares WHERE item_type = "file" AND item_id = ?').run(f.id);
    db.prepare('DELETE FROM public_links WHERE item_type = "file" AND item_id = ?').run(f.id);
    db.prepare('DELETE FROM files WHERE id = ?').run(f.id);
  }

  const trashedFolders = db.prepare('SELECT id FROM folders WHERE owner_id = ? AND deleted_at IS NOT NULL').all(userId) as any[];
  for (const f of trashedFolders) {
    db.prepare('DELETE FROM shares WHERE item_type = "folder" AND item_id = ?').run(f.id);
    db.prepare('DELETE FROM public_links WHERE item_type = "folder" AND item_id = ?').run(f.id);
    db.prepare('DELETE FROM folders WHERE id = ?').run(f.id);
  }
}

// SHARING
export function localShareItem(
  ownerId: string,
  itemType: ItemType,
  itemId: string,
  targetEmail: string,
  permission: SharePermission
): Share {
  const db = getLocalDb();
  const targetUser = db.prepare('SELECT id, full_name, email FROM profiles WHERE lower(email) = lower(?)').get(targetEmail) as any;
  if (!targetUser) {
    throw new Error(`"${targetEmail}" e-posta adresine sahip bir kullanıcı bulunamadı.`);
  }

  if (targetUser.id === ownerId) {
    throw new Error('Bir öğeyi kendi hesabınızla paylaşamazsınız.');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO shares (id, owner_id, shared_with_user_id, item_type, item_id, permission, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (shared_with_user_id, item_type, item_id) DO UPDATE SET
      permission = excluded.permission,
      updated_at = excluded.updated_at
  `).run(id, ownerId, targetUser.id, itemType, itemId, permission, now, now);

  return {
    id,
    owner_id: ownerId,
    shared_with_user_id: targetUser.id,
    item_type: itemType,
    item_id: itemId,
    permission,
    created_at: now,
    updated_at: now,
    shared_with: targetUser,
  };
}

export function localListSharedWithMe(userId: string) {
  const db = getLocalDb();
  const shares = db.prepare(`
    SELECT s.*, p.full_name as owner_name, p.email as owner_email
    FROM shares s
    JOIN profiles p ON s.owner_id = p.id
    WHERE s.shared_with_user_id = ?
  `).all(userId) as any[];

  const folders: Array<Folder & { shareInfo: Share }> = [];
  const files: Array<FileItem & { shareInfo: Share }> = [];

  for (const s of shares) {
    if (s.item_type === 'folder') {
      const folder = db.prepare(`
        SELECT f.*, p.full_name as owner_name, p.email as owner_email
        FROM folders f
        JOIN profiles p ON f.owner_id = p.id
        WHERE f.id = ? AND f.deleted_at IS NULL
      `).get(s.item_id) as any;

      if (folder) {
        folders.push({
          ...folder,
          is_starred: Boolean(folder.is_starred),
          owner: { id: folder.owner_id, full_name: folder.owner_name, email: folder.owner_email, created_at: '', updated_at: '' },
          shareInfo: s,
        });
      }
    } else {
      const file = db.prepare(`
        SELECT f.*, p.full_name as owner_name, p.email as owner_email
        FROM files f
        JOIN profiles p ON f.owner_id = p.id
        WHERE f.id = ? AND f.deleted_at IS NULL
      `).get(s.item_id) as any;

      if (file) {
        files.push({
          ...file,
          is_starred: Boolean(file.is_starred),
          owner: { id: file.owner_id, full_name: file.owner_name, email: file.owner_email, created_at: '', updated_at: '' },
          shareInfo: s,
        });
      }
    }
  }

  return toPlain({ folders, files });
}

export function localListSharesForItem(itemType: ItemType, itemId: string): Share[] {
  const db = getLocalDb();
  const rows = db.prepare(`
    SELECT s.*, p.full_name as shared_with_name, p.email as shared_with_email
    FROM shares s
    JOIN profiles p ON s.shared_with_user_id = p.id
    WHERE s.item_type = ? AND s.item_id = ?
  `).all(itemType, itemId) as any[];

  return toPlain(rows.map((r) => ({
    id: r.id,
    owner_id: r.owner_id,
    shared_with_user_id: r.shared_with_user_id,
    item_type: r.item_type,
    item_id: r.item_id,
    permission: r.permission,
    created_at: r.created_at,
    updated_at: r.updated_at,
    shared_with: {
      id: r.shared_with_user_id,
      full_name: r.shared_with_name,
      email: r.shared_with_email,
      created_at: '',
      updated_at: '',
    },
  })));
}

export function localUpdateSharePermission(shareId: string, permission: SharePermission) {
  const db = getLocalDb();
  const now = new Date().toISOString();
  db.prepare('UPDATE shares SET permission = ?, updated_at = ? WHERE id = ?').run(permission, now, shareId);
}

export function localRemoveShare(shareId: string) {
  const db = getLocalDb();
  db.prepare('DELETE FROM shares WHERE id = ?').run(shareId);
}

// PERMISSIONS CHECK
export function localCheckFolderAccess(folderId: string | null, userId: string, requiredPerm: string = 'viewer') {
  if (!folderId) return { allowed: true, isOwner: true, permission: 'owner' };
  const db = getLocalDb();

  const folder = db.prepare('SELECT id, owner_id, parent_id, deleted_at FROM folders WHERE id = ?').get(folderId) as any;
  if (!folder) return { allowed: false, isOwner: false, permission: null, error: 'Klasör bulunamadı.' };
  if (folder.deleted_at && folder.owner_id !== userId) return { allowed: false, isOwner: false, permission: null, error: 'Erişim engellendi.' };

  if (folder.owner_id === userId) return { allowed: true, isOwner: true, permission: 'owner' };
  if (requiredPerm === 'owner') return { allowed: false, isOwner: false, permission: null, error: 'Yalnızca sahip işlem yapabilir.' };

  // Recursive ancestor check
  let curr: string | null = folderId;
  let highestPerm: 'editor' | 'viewer' | null = null;
  let depth = 0;

  while (curr && depth < 20) {
    const s = db.prepare('SELECT permission FROM shares WHERE item_type = "folder" AND item_id = ? AND shared_with_user_id = ?').get(curr, userId) as any;
    if (s) {
      if (s.permission === 'editor') {
        highestPerm = 'editor';
        break;
      }
      if (s.permission === 'viewer' && !highestPerm) highestPerm = 'viewer';
    }
    const p = db.prepare('SELECT parent_id FROM folders WHERE id = ?').get(curr) as any;
    curr = p ? p.parent_id : null;
    depth++;
  }

  if (!highestPerm) return { allowed: false, isOwner: false, permission: null, error: 'Erişim izniniz yok.' };
  if (requiredPerm === 'editor' && highestPerm !== 'editor') {
    return { allowed: false, isOwner: false, permission: highestPerm, error: 'Düzenleme yetkisi gerekiyor.' };
  }

  return { allowed: true, isOwner: false, permission: highestPerm };
}

export function localCheckFileAccess(fileId: string, userId: string, requiredPerm: string = 'viewer') {
  const db = getLocalDb();
  const file = db.prepare('SELECT id, owner_id, folder_id, deleted_at FROM files WHERE id = ?').get(fileId) as any;
  if (!file) return { allowed: false, isOwner: false, permission: null, error: 'Dosya bulunamadı.' };
  if (file.deleted_at && file.owner_id !== userId) return { allowed: false, isOwner: false, permission: null, error: 'Erişim engellendi.' };

  if (file.owner_id === userId) return { allowed: true, isOwner: true, permission: 'owner' };
  if (requiredPerm === 'owner') return { allowed: false, isOwner: false, permission: null, error: 'Yalnızca sahip işlem yapabilir.' };

  const directShare = db.prepare('SELECT permission FROM shares WHERE item_type = "file" AND item_id = ? AND shared_with_user_id = ?').get(fileId, userId) as any;
  if (directShare) {
    if (requiredPerm === 'viewer') return { allowed: true, isOwner: false, permission: directShare.permission };
    if (requiredPerm === 'editor') {
      if (directShare.permission === 'editor') return { allowed: true, isOwner: false, permission: 'editor' };
      return { allowed: false, isOwner: false, permission: 'viewer', error: 'Düzenleme yetkisi gerekiyor.' };
    }
  }

  if (file.folder_id) {
    return localCheckFolderAccess(file.folder_id, userId, requiredPerm);
  }

  return { allowed: false, isOwner: false, permission: null, error: 'Yetkiniz bulunmuyor.' };
}

// EXTRAS
export function localToggleStar(itemType: ItemType, itemId: string, isStarred: boolean) {
  const db = getLocalDb();
  const table = itemType === 'folder' ? 'folders' : 'files';
  db.prepare(`UPDATE ${table} SET is_starred = ? WHERE id = ?`).run(isStarred ? 1 : 0, itemId);
}

export function localListStarred(userId: string) {
  const db = getLocalDb();
  const folders = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM folders f
    JOIN profiles p ON f.owner_id = p.id
    WHERE f.owner_id = ? AND f.is_starred = 1 AND f.deleted_at IS NULL
    ORDER BY f.name ASC
  `).all(userId) as any[];

  const files = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM files f
    JOIN profiles p ON f.owner_id = p.id
    WHERE f.owner_id = ? AND f.is_starred = 1 AND f.deleted_at IS NULL
    ORDER BY f.created_at DESC
  `).all(userId) as any[];

  return toPlain({
    folders: folders.map((r) => ({ ...r, is_starred: true, owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' } })),
    files: files.map((r) => ({ ...r, is_starred: true, owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' } })),
  });
}

export function localSearch(userId: string, query: string) {
  const db = getLocalDb();
  const clean = `%${query.toLowerCase()}%`;

  const folders = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM folders f
    JOIN profiles p ON f.owner_id = p.id
    WHERE (f.owner_id = ? OR f.id IN (SELECT item_id FROM shares WHERE shared_with_user_id = ? AND item_type = "folder"))
      AND f.deleted_at IS NULL
      AND lower(f.name) LIKE ?
    ORDER BY f.name ASC
  `).all(userId, userId, clean) as any[];

  const files = db.prepare(`
    SELECT f.*, p.full_name as owner_name, p.email as owner_email
    FROM files f
    JOIN profiles p ON f.owner_id = p.id
    WHERE (f.owner_id = ? OR f.id IN (SELECT item_id FROM shares WHERE shared_with_user_id = ? AND item_type = "file"))
      AND f.deleted_at IS NULL
      AND lower(f.name) LIKE ?
    ORDER BY f.created_at DESC
  `).all(userId, userId, clean) as any[];

  return toPlain({
    folders: folders.map((r) => ({ ...r, is_starred: Boolean(r.is_starred), owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' } })),
    files: files.map((r) => ({ ...r, is_starred: Boolean(r.is_starred), owner: { id: r.owner_id, full_name: r.owner_name, email: r.owner_email, created_at: '', updated_at: '' } })),
  });
}

export function localLogActivity(userId: string, action: string, itemType: ItemType, itemId: string, itemName?: string) {
  const db = getLocalDb();
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare('INSERT INTO activity_logs VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    id,
    userId,
    action,
    itemType,
    itemId,
    itemName || '',
    now
  );
}

export function localListRecent(userId: string) {
  const db = getLocalDb();
  const logs = db.prepare('SELECT * FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').all(userId) as any[];

  const seen = new Set<string>();
  const distinctLogs = [];
  for (const l of logs) {
    if (!seen.has(l.item_id)) {
      seen.add(l.item_id);
      distinctLogs.push(l);
    }
  }

  const results = [];
  for (const log of distinctLogs) {
    if (log.item_type === 'folder') {
      const folder = localGetFolder(log.item_id);
      if (folder && !folder.deleted_at) {
        results.push({ ...log, folder });
      }
    } else {
      const file = localGetFile(log.item_id);
      if (file && !file.deleted_at) {
        results.push({ ...log, file });
      }
    }
  }

  return { activities: results };
}

export function localCreatePublicLink(ownerId: string, itemType: ItemType, itemId: string, expiresInHours = 72) {
  const db = getLocalDb();
  const id = crypto.randomUUID();
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + expiresInHours * 3600 * 1000).toISOString();
  const now = new Date().toISOString();

  db.prepare('INSERT INTO public_links VALUES (?, ?, ?, ?, ?, ?, 1, ?)').run(
    id,
    token,
    itemType,
    itemId,
    ownerId,
    expiresAt,
    now
  );

  return {
    id,
    token,
    item_type: itemType,
    item_id: itemId,
    owner_id: ownerId,
    expires_at: expiresAt,
    is_active: true,
    created_at: now,
  };
}

export function localGetPublicItem(token: string) {
  const db = getLocalDb();
  const link = db.prepare('SELECT * FROM public_links WHERE token = ? AND is_active = 1').get(token) as any;
  if (!link) return { link: null, error: 'Geçersiz veya süresi dolmuş bağlantı.' };

  if (link.expires_at && new Date(link.expires_at) < new Date()) {
    return { link: null, error: 'Bu bağlantının süresi dolmuştur.' };
  }

  if (link.item_type === 'file') {
    const file = localGetFile(link.item_id);
    if (!file || file.deleted_at) return { link: null, error: 'Dosya bulunamadı veya silinmiş.' };
    return {
      link,
      file,
      previewUrl: `/api/files/${file.id}/preview`,
      downloadUrl: `/api/files/${file.id}/download`,
    };
  } else {
    const folder = localGetFolder(link.item_id);
    if (!folder || folder.deleted_at) return { link: null, error: 'Klasör bulunamadı veya silinmiş.' };
    const subfolders = localListFolders(folder.owner_id, folder.id);
    const files = localListFiles(folder.owner_id, folder.id);
    return { link, folder, subfolders, files };
  }
}

export function localRevokePublicLink(linkId: string, ownerId: string) {
  const db = getLocalDb();
  db.prepare('UPDATE public_links SET is_active = 0 WHERE id = ? AND owner_id = ?').run(linkId, ownerId);
}
