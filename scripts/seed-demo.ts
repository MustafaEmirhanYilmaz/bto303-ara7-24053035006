import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables from .env.local or .env
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey || supabaseUrl.includes('placeholder')) {
  console.error('❌ Hata: NEXT_PUBLIC_SUPABASE_URL veya SUPABASE_SERVICE_ROLE_KEY geçerli değil.');
  console.error('Lütfen .env.local dosyanızdaki Supabase bağlantı anahtarlarını kontrol edin.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Minimal valid file buffers for real magic-bytes compatibility
// 1. Valid 1x1 PNG
const validPngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

// 2. Valid minimal JPEG
const validJpgBuffer = Buffer.from([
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

// 3. Valid minimal PDF
const validPdfBuffer = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj\n3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R/Resources<<>>>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000052 00000 n\n0000000108 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n185\n%%EOF\n'
);

async function getOrCreateUser(email: string, pass: string, name: string) {
  // Check if exists
  const { data: users } = await supabase.auth.admin.listUsers();
  const existing = users?.users?.find((u) => u.email?.toLowerCase() === email.toLowerCase());

  if (existing) {
    console.log(`✓ Kullanıcı mevcut: ${email} (${existing.id})`);
    // Ensure metadata and password are set
    await supabase.auth.admin.updateUserById(existing.id, {
      password: pass,
      user_metadata: { full_name: name },
      email_confirm: true,
    });
    // Ensure profile row
    await supabase.from('profiles').upsert({
      id: existing.id,
      full_name: name,
      email: email,
      updated_at: new Date().toISOString(),
    });
    return existing.id;
  }

  // Create new user
  const { data: newUser, error } = await supabase.auth.admin.createUser({
    email,
    password: pass,
    email_confirm: true,
    user_metadata: { full_name: name },
  });

  if (error || !newUser.user) {
    throw new Error(`Kullanıcı oluşturulamadı (${email}): ${error?.message}`);
  }

  console.log(`✓ Yeni kullanıcı oluşturuldu: ${email} (${newUser.user.id})`);

  await supabase.from('profiles').upsert({
    id: newUser.user.id,
    full_name: name,
    email: email,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  return newUser.user.id;
}

async function getOrCreateFolder(name: string, ownerId: string, parentId: string | null = null) {
  let query = supabase
    .from('folders')
    .select('id')
    .eq('owner_id', ownerId)
    .is('deleted_at', null)
    .eq('name', name);

  if (parentId) {
    query = query.eq('parent_id', parentId);
  } else {
    query = query.is('parent_id', null);
  }

  const { data: existing } = await query.maybeSingle();
  if (existing) {
    return existing.id;
  }

  const { data: newFolder, error } = await supabase
    .from('folders')
    .insert({
      name,
      owner_id: ownerId,
      parent_id: parentId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (error || !newFolder) {
    throw new Error(`Klasör oluşturulamadı (${name}): ${error?.message}`);
  }

  return newFolder.id;
}

async function uploadSampleFile(
  fileName: string,
  buffer: Buffer,
  mimeType: string,
  ownerId: string,
  folderId: string | null
) {
  let query = supabase
    .from('files')
    .select('id')
    .eq('owner_id', ownerId)
    .is('deleted_at', null)
    .eq('name', fileName);

  if (folderId) {
    query = query.eq('folder_id', folderId);
  } else {
    query = query.is('folder_id', null);
  }

  const { data: existing } = await query.maybeSingle();
  if (existing) {
    return existing.id;
  }

  const storageUuid = crypto.randomUUID();
  const storagePath = `${ownerId}/${storageUuid}-${fileName}`;

  // Upload to Supabase Storage
  const { error: storageError } = await supabase.storage
    .from('mini-drive-files')
    .upload(storagePath, buffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (storageError) {
    console.warn(`Storage yükleme uyarısı (${fileName}): ${storageError.message}`);
  }

  // Insert to DB
  const { data: newFile, error: dbError } = await supabase
    .from('files')
    .insert({
      name: fileName,
      original_name: fileName,
      mime_type: mimeType,
      size: buffer.length,
      owner_id: ownerId,
      folder_id: folderId,
      storage_path: storagePath,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (dbError || !newFile) {
    throw new Error(`Dosya DB kaydı oluşturulamadı (${fileName}): ${dbError?.message}`);
  }

  return newFile.id;
}

async function main() {
  console.log('🚀 Mini Drive - Demo Tohumlama (Seed) Başlatılıyor...');

  // 1. Ensure private storage bucket exists
  const { data: buckets } = await supabase.storage.listBuckets();
  const bucketExists = buckets?.some((b) => b.id === 'mini-drive-files');

  if (!bucketExists) {
    console.log('📦 mini-drive-files depolama sepeti oluşturuluyor (Private)...');
    await supabase.storage.createBucket('mini-drive-files', {
      public: false,
      fileSizeLimit: 3145728, // 3MB
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    });
  }

  // 2. Create / Get Demo Users
  const userAId = await getOrCreateUser('a@demo.com', 'Demo1234', 'Hesap A (Demo)');
  const userBId = await getOrCreateUser('b@demo.com', 'Demo1234', 'Hesap B (Demo)');

  // 3. Create Folder Structure for Hesap A (3 Levels Deep)
  console.log('📂 Hesap A için klasör yapısı oluşturuluyor...');
  // Üniversite
  const uniId = await getOrCreateFolder('Üniversite', userAId, null);
  // Üniversite -> BTÖ-303
  const btoId = await getOrCreateFolder('BTÖ-303', userAId, uniId);
  // Üniversite -> BTÖ-303 -> Ödevler & Ders Notları (Level 3!)
  const odevlerId = await getOrCreateFolder('Ödevler', userAId, btoId);
  const dersNotlariId = await getOrCreateFolder('Ders Notları', userAId, btoId);
  // Üniversite -> Projeler
  const projelerId = await getOrCreateFolder('Projeler', userAId, uniId);

  // Kişisel
  const kisiselId = await getOrCreateFolder('Kişisel', userAId, null);
  const belgelerId = await getOrCreateFolder('Belgeler', userAId, kisiselId);
  const gorsellerId = await getOrCreateFolder('Görseller', userAId, kisiselId);

  // Paylaşılan Klasör
  const paylasilanKlasorId = await getOrCreateFolder('Paylaşılan Klasör', userAId, null);

  // 4. Upload Sample Files to Hesap A
  console.log('📄 Hesap A için örnek dosyalar yükleniyor...');
  await uploadSampleFile('BTO303_AraUygulama6_Raporu.pdf', validPdfBuffer, 'application/pdf', userAId, odevlerId);
  await uploadSampleFile('Hafta_6_Ders_Notu.pdf', validPdfBuffer, 'application/pdf', userAId, dersNotlariId);
  await uploadSampleFile('BTO_Donem_Projesi.pdf', validPdfBuffer, 'application/pdf', userAId, projelerId);
  await uploadSampleFile('Kimlik_Belgesi.pdf', validPdfBuffer, 'application/pdf', userAId, belgelerId);
  await uploadSampleFile('Gazi_Logo.png', validPngBuffer, 'image/png', userAId, gorsellerId);
  await uploadSampleFile('Proje_Sunumu.pdf', validPdfBuffer, 'application/pdf', userAId, paylasilanKlasorId);
  await uploadSampleFile('Ortak_Calisma_Gorseli.jpg', validJpgBuffer, 'image/jpeg', userAId, paylasilanKlasorId);

  // 5. Share "Paylaşılan Klasör" with Hesap B (Editor Permission)
  console.log('🤝 Paylaşılan Klasör Hesap B ile paylaşılıyor (Editor yetkisi)...');
  await supabase.from('shares').upsert(
    {
      owner_id: userAId,
      shared_with_user_id: userBId,
      item_type: 'folder',
      item_id: paylasilanKlasorId,
      permission: 'editor',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'shared_with_user_id,item_type,item_id' }
  );

  // 6. Create Private Folders and Files for Hesap B
  console.log('📂 Hesap B için özel klasör ve dosyalar oluşturuluyor...');
  const bOzelKlasorId = await getOrCreateFolder('B Özel Çalışma Alanı', userBId, null);
  await uploadSampleFile('B_Notlar.pdf', validPdfBuffer, 'application/pdf', userBId, bOzelKlasorId);
  await uploadSampleFile('B_Ekran_Goruntusu.png', validPngBuffer, 'image/png', userBId, null);

  console.log('✅ Demo tohumlama işlemi başarıyla tamamlandı!');
  console.log('Hesap A: a@demo.com / Demo1234 (Sahip)');
  console.log('Hesap B: b@demo.com / Demo1234 (Paylaşılan Editor)');
}

main().catch((err) => {
  console.error('❌ Demo tohumlama hatası:', err);
  process.exit(1);
});
